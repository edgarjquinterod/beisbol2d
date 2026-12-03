import type {
  BallLanding,
  Batter,
  GameState,
  OutcomeCode,
  Pitcher,
  PitchFeedback,
  PitchType,
  SwingType,
} from '../types/baseball';

export interface PitchSpec {
  type: PitchType;
  name: string;
  shortName: string;
  baseMph: number;
  breakX: number; // positivo = hacia la derecha de la vista del bateador (para pitcher derecho)
  breakY: number; // positivo = caída hacia abajo en la zona
  flightMs: number;
  color: string;
}

export const PITCH_SPECS: Record<PitchType, PitchSpec> = {
  '4SFB': {
    type: '4SFB',
    name: 'Recta 4 Costuras',
    shortName: 'RECTA',
    baseMph: 94,
    breakX: -0.05,
    breakY: -0.06,
    flightMs: 470,
    color: '#ef4444',
  },
  SL: {
    type: 'SL',
    name: 'Slider Cortante',
    shortName: 'SLIDER',
    baseMph: 86,
    breakX: 0.28,
    breakY: 0.16,
    flightMs: 530,
    color: '#38bdf8',
  },
  CB: {
    type: 'CB',
    name: 'Curva 12-6',
    shortName: 'CURVA',
    baseMph: 78,
    breakX: 0.1,
    breakY: 0.4,
    flightMs: 610,
    color: '#a855f7',
  },
  CH: {
    type: 'CH',
    name: 'Cambio de Velocidad',
    shortName: 'CAMBIO',
    baseMph: 82,
    breakX: -0.18,
    breakY: 0.24,
    flightMs: 585,
    color: '#34d399',
  },
};

export interface PitchPlan {
  pitchType: PitchType;
  spec: PitchSpec;
  mph: number;
  flightMs: number;
  targetX: number; // -1..1 = bordes de la zona de strike
  targetY: number;
  startX: number;
  startY: number;
  finalX: number;
  finalY: number;
  isStrike: boolean;
}

export interface SwingEvaluation {
  kind: 'take' | 'whiff' | 'foul' | 'inPlay';
  outcomeCode: OutcomeCode | null;
  feedback: PitchFeedback;
  landing: BallLanding | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function isPointInStrikeZone(x: number, y: number): boolean {
  // Margen realista de pelota (~0.11 unidades normalizadas sobre el borde)
  return Math.abs(x) <= 1.09 && Math.abs(y) <= 1.09;
}

export function getPciRadius(batter: Batter, swingType: SwingType): number {
  const contact = batter.ratings?.contact ?? 75;
  const base = 0.28 + ((contact - 50) / 50) * 0.14; // ~0.28 .. 0.42
  if (swingType === 'contact') return base * 1.25;
  if (swingType === 'power') return base * 0.78;
  if (swingType === 'bunt') return base * 1.45;
  return base;
}

/**
 * Crea el plan físico de un lanzamiento desde la mano del pitcher hasta el plato.
 * @param meterAccuracy 0..1 (1 = centro de la franja verde; <0.5 = fallo que abre el envío)
 */
export function createPitchPlan(
  pitchType: PitchType,
  targetX: number,
  targetY: number,
  pitcher: Pitcher,
  stamina: number,
  meterAccuracy: number,
  rng?: () => number,
): PitchPlan {
  const spec = PITCH_SPECS[pitchType];
  const rand = rng ?? Math.random;

  const velRating = pitcher.ratings?.velocity ?? 78;
  const ctrlRating = pitcher.ratings?.control ?? 76;
  const brkRating = pitcher.ratings?.break ?? 78;

  const staminaFactor = 0.88 + (clamp(stamina, 15, 100) / 100) * 0.12;
  const mphDelta = ((velRating - 78) / 20) * 4.5 + (rand() * 2 - 1);
  const mph = Math.round((spec.baseMph + mphDelta) * staminaFactor);

  // El pitcher zurdo invierte el quiebre horizontal
  const handSign = pitcher.throws === 'L' ? -1 : 1;
  const breakScale = 0.8 + ((brkRating - 60) / 40) * 0.45;
  const bx = spec.breakX * handSign * breakScale;
  const by = spec.breakY * breakScale;

  // Dispersión según control + precisión del medidor + cansancio
  const baseSpread = (1 - meterAccuracy) * 0.48 + (100 - ctrlRating) * 0.0032 + (100 - stamina) * 0.0028;
  const errX = (rand() * 2 - 1) * baseSpread;
  const errY = (rand() * 2 - 1) * baseSpread;

  const finalX = clamp(targetX + errX, -1.55, 1.55);
  const finalY = clamp(targetY + errY, -1.55, 1.55);

  const startX = clamp(finalX - bx, -1.55, 1.55);
  const startY = clamp(finalY - by, -1.55, 1.55);

  const flightMs = Math.round(spec.flightMs * (spec.baseMph / Math.max(70, mph)));

  return {
    pitchType,
    spec,
    mph,
    flightMs,
    targetX,
    targetY,
    startX,
    startY,
    finalX,
    finalY,
    isStrike: isPointInStrikeZone(finalX, finalY),
  };
}

function computeLandingCoords(
  timingNorm: number, // -1 (muy temprano/pull) .. +1 (muy tarde/opuesto)
  batterBats: 'R' | 'L' | 'S',
  code: OutcomeCode,
): BallLanding {
  const pullSign = batterBats === 'L' ? 1 : -1; // Pull para derecho va hacia LF (-x)
  const angleOffset = timingNorm * 0.85 * -pullSign; // pull = negativo en derecho

  let radius = 210;
  if (code === 'HR') radius = 385;
  else if (code === '3B') radius = 315;
  else if (code === '2B') radius = 285;
  else if (code === '1B') radius = 215;
  else if (code === 'FO' || code === 'SF') radius = 265;
  else if (code === 'GO' || code === 'DP') radius = 115;
  else if (code === 'PO') radius = 85;

  const rad = (-Math.PI / 2) + angleOffset * 0.62;
  const x = Math.round(600 + Math.cos(rad) * radius);
  const y = Math.round(672 + Math.sin(rad) * radius);
  return { x, y, code };
}

export function evaluateTakePitch(plan: PitchPlan): SwingEvaluation {
  const resultLabel = plan.isStrike ? 'Strike Cantado' : 'Bola';
  return {
    kind: 'take',
    outcomeCode: null,
    landing: null,
    feedback: {
      pitchType: plan.pitchType,
      pitchName: plan.spec.name,
      mph: plan.mph,
      targetX: plan.targetX,
      targetY: plan.targetY,
      finalX: plan.finalX,
      finalY: plan.finalY,
      pciX: null,
      pciY: null,
      swingType: null,
      timingLabel: 'Sin Swing',
      contactQuality: plan.isStrike ? 'Mirando Strike' : 'Buena Vista',
      exitVelo: null,
      launchAngle: null,
      distanceFt: null,
      isStrike: plan.isStrike,
      resultLabel,
    },
  };
}

/**
 * Evalúa el swing del bateador combinando distancia PCI y error de timing en ms.
 * @param timingErrorMs negativo = temprano, 0 = perfecto, positivo = tarde
 */
export function evaluateSwing(
  plan: PitchPlan,
  pciX: number,
  pciY: number,
  timingErrorMs: number,
  swingType: SwingType,
  batter: Batter,
  pitcher: Pitcher,
  state: GameState,
  rng?: () => number,
): SwingEvaluation {
  const rand = rng ?? Math.random;
  const vision = batter.ratings?.vision ?? 75;
  const power = batter.ratings?.power ?? 74;
  const speed = batter.ratings?.speed ?? 72;
  const brk = pitcher.ratings?.break ?? 76;

  const pciRadius = getPciRadius(batter, swingType);
  const dx = plan.finalX - pciX;
  const dy = plan.finalY - pciY;
  const dist = Math.hypot(dx, dy);

  const timingWindowMs = 155 + (vision - 50) * 1.15 - (brk - 75) * 0.45;
  const absTiming = Math.abs(timingErrorMs);

  let timingLabel = '¡PERFECTO!';
  if (timingErrorMs < -85) timingLabel = 'Muy Temprano';
  else if (timingErrorMs < -28) timingLabel = 'Temprano';
  else if (timingErrorMs > 85) timingLabel = 'Muy Tarde';
  else if (timingErrorMs > 28) timingLabel = 'Tarde';

  const makeFeedback = (
    contactQuality: string,
    resultLabel: string,
    exitVelo: number | null,
    launchAngle: number | null,
    distanceFt: number | null,
  ): PitchFeedback => ({
    pitchType: plan.pitchType,
    pitchName: plan.spec.name,
    mph: plan.mph,
    targetX: plan.targetX,
    targetY: plan.targetY,
    finalX: plan.finalX,
    finalY: plan.finalY,
    pciX,
    pciY,
    swingType,
    timingLabel,
    contactQuality,
    exitVelo,
    launchAngle,
    distanceFt,
    isStrike: plan.isStrike,
    resultLabel,
  });

  // 1. Abanico (Whiff) si falla el PCI o el timing está muy fuera de rango
  if (dist > pciRadius * 1.32 || absTiming > timingWindowMs * 1.18) {
    return {
      kind: 'whiff',
      outcomeCode: null,
      landing: null,
      feedback: makeFeedback('Sin Contacto', 'Strike Abanicando', null, null, null),
    };
  }

  // Bunt especial
  if (swingType === 'bunt') {
    if (dist > pciRadius * 1.05 || absTiming > timingWindowMs) {
      return {
        kind: 'foul',
        outcomeCode: null,
        landing: null,
        feedback: makeFeedback('Toque Foul', 'Foul', null, null, null),
      };
    }
    const buntHit = speed >= 82 && rand() < 0.38;
    const code: OutcomeCode = buntHit ? '1B' : 'GO';
    const ev = 48 + Math.round(rand() * 12);
    return {
      kind: 'inPlay',
      outcomeCode: code,
      landing: computeLandingCoords(0, batter.bats, code),
      feedback: makeFeedback('Toque', buntHit ? 'Sencillo de Toque' : 'Out en 1ª', ev, -4, 65),
    };
  }

  // 2. Foul si está en el borde del PCI o del timing
  if (dist > pciRadius * 0.92 || absTiming > timingWindowMs * 0.88) {
    return {
      kind: 'foul',
      outcomeCode: null,
      landing: null,
      feedback: makeFeedback('Borde / Foul', 'Foul', 74 + Math.round(rand() * 16), 34, null),
    };
  }

  // 3. Contacto en juego: calcular calidad (0..1)
  const pciScore = clamp(1 - dist / (pciRadius * 0.92), 0, 1);
  const timingScore = clamp(1 - absTiming / (timingWindowMs * 0.88), 0, 1);
  const quality = pciScore * 0.56 + timingScore * 0.44;

  const isPerfect = pciScore >= 0.72 && timingScore >= 0.72;
  const powerBoost = swingType === 'power' ? 6.5 : swingType === 'contact' ? -4.5 : 0;
  const exitVelo = Math.round(
    clamp(
      71 + quality * 36 + ((power - 70) / 30) * 6 + powerBoost + (rand() * 4 - 2),
      64,
      117,
    ),
  );

  // Ángulo de salida influenciado por distancia vertical PCI vs bola (PCI abajo = elevado)
  const launchAngle = Math.round(clamp(12 + dy * 48 + (rand() * 12 - 6), -12, 62));

  let outcomeCode: OutcomeCode = 'GO';
  let contactQuality = 'Contacto Regular';
  let distanceFt = Math.round(110 + exitVelo * 2.1);

  if (isPerfect && launchAngle >= 18 && launchAngle <= 38 && exitVelo >= 99) {
    outcomeCode = 'HR';
    contactQuality = '¡PERFECTO-PERFECTO!';
    distanceFt = Math.round(385 + (exitVelo - 98) * 5.2 + rand() * 18);
  } else if (exitVelo >= 101 && launchAngle >= 20 && launchAngle <= 40 && rand() < 0.72) {
    outcomeCode = 'HR';
    contactQuality = 'Batazo Sólido';
    distanceFt = Math.round(372 + (exitVelo - 96) * 4.5 + rand() * 16);
  } else if (launchAngle > 44) {
    outcomeCode = 'PO';
    contactQuality = 'Elevado Corto';
    distanceFt = Math.round(145 + rand() * 55);
  } else if (launchAngle < 4) {
    // Roletazo: posible DP si hay corredor en 1B y < 2 outs, o infield hit si es rápido
    if (state.bases.first && state.outs < 2 && exitVelo >= 88 && rand() < 0.46) {
      outcomeCode = 'DP';
      contactQuality = 'Rola de Doble Play';
    } else if (exitVelo >= 98 && speed >= 80 && rand() < 0.28) {
      outcomeCode = '1B';
      contactQuality = 'Infield Hit';
    } else {
      outcomeCode = 'GO';
      contactQuality = 'Roletazo';
    }
    distanceFt = Math.round(65 + rand() * 55);
  } else if (quality >= 0.72 && exitVelo >= 93) {
    const r = rand();
    if (r < 0.16 && speed >= 76) {
      outcomeCode = '3B';
      distanceFt = Math.round(335 + rand() * 30);
    } else if (r < 0.68) {
      outcomeCode = '2B';
      distanceFt = Math.round(295 + rand() * 45);
    } else {
      outcomeCode = '1B';
      distanceFt = Math.round(215 + rand() * 45);
    }
    contactQuality = isPerfect ? '¡PERFECTO-PERFECTO!' : 'Contacto Sólido';
  } else if (quality >= 0.46) {
    if (launchAngle >= 24 && rand() < 0.48) {
      if (state.bases.third && state.outs < 2) {
        outcomeCode = 'SF';
        contactQuality = 'Fly Profundo';
      } else {
        outcomeCode = 'FO';
        contactQuality = 'Elevado al Jardín';
      }
      distanceFt = Math.round(265 + rand() * 45);
    } else {
      outcomeCode = rand() < 0.68 ? '1B' : 'GO';
      contactQuality = outcomeCode === '1B' ? 'Línea Limpia' : 'Roletazo';
      distanceFt = outcomeCode === '1B' ? Math.round(195 + rand() * 45) : Math.round(95 + rand() * 35);
    }
  } else {
    if (launchAngle >= 18) {
      outcomeCode = state.bases.third && state.outs < 2 && rand() < 0.35 ? 'SF' : 'FO';
      contactQuality = 'Elevado Dominado';
      distanceFt = Math.round(220 + rand() * 50);
    } else {
      outcomeCode = state.bases.first && state.outs < 2 && rand() < 0.35 ? 'DP' : 'GO';
      contactQuality = 'Contacto Débil';
      distanceFt = Math.round(80 + rand() * 45);
    }
  }

  const timingNorm = clamp(timingErrorMs / timingWindowMs, -1, 1);
  const landing = computeLandingCoords(timingNorm, batter.bats, outcomeCode);

  const labelMap: Record<OutcomeCode, string> = {
    HR: '¡JONRÓN!',
    '3B': '¡TRIPLE!',
    '2B': '¡DOBLE!',
    '1B': 'Sencillo',
    BB: 'Base por Bolas',
    SO: 'Ponche',
    GO: 'Ground Out',
    FO: 'Fly Out',
    PO: 'Pop Out',
    DP: '¡Doble Play!',
    SF: 'Fly de Sacrificio',
    ERR: 'Error Defensivo',
    HBP: 'Pelotazo',
    WP: 'Wild Pitch',
    BUNT: 'Toque de Sacrificio',
  };

  return {
    kind: 'inPlay',
    outcomeCode,
    landing,
    feedback: makeFeedback(contactQuality, labelMap[outcomeCode], exitVelo, launchAngle, distanceFt),
  };
}

/** Decide qué lanzamiento y ubicación tira la IA cuando está en la lomita */
export function decideAiPitch(
  state: GameState,
  pitcher: Pitcher,
  _batter: Batter,
  rng?: () => number,
): { pitchType: PitchType; targetX: number; targetY: number; meterAccuracy: number } {
  const rand = rng ?? Math.random;
  const repertoire = pitcher.pitches ?? ['4SFB', 'SL', 'CB', 'CH'];
  let pitchType: PitchType = repertoire[Math.floor(rand() * repertoire.length)];

  if (state.strikes === 2 && rand() < 0.65) {
    pitchType = rand() < 0.5 ? 'SL' : 'CB';
  } else if (state.balls >= 3) {
    pitchType = '4SFB';
  }

  // Con 3 bolas busca la zona; con 2 strikes pinta esquinas o tira fuera para provocar abanico
  const throwStrikeBias = state.balls >= 3 ? 0.9 : state.strikes === 2 ? 0.52 : 0.72;
  const inZone = rand() < throwStrikeBias;

  const targetX = inZone
    ? (rand() * 1.4 - 0.7)
    : (rand() < 0.5 ? -1 : 1) * (0.95 + rand() * 0.35);
  const targetY = inZone
    ? (rand() * 1.4 - 0.7)
    : (rand() < 0.5 ? -1 : 1) * (0.92 + rand() * 0.35);

  const ctrl = pitcher.ratings?.control ?? 76;
  const meterAccuracy = clamp(0.62 + (ctrl - 65) * 0.008 + (rand() * 0.24 - 0.12), 0.35, 0.98);

  return { pitchType, targetX, targetY, meterAccuracy };
}

/** Decide si la IA batea o deja pasar el lanzamiento y qué tan bien coloca el PCI/timing */
export function decideAiSwing(
  plan: PitchPlan,
  state: GameState,
  batter: Batter,
  pitcher: Pitcher,
  rng?: () => number,
): SwingEvaluation {
  const rand = rng ?? Math.random;
  const vision = batter.ratings?.vision ?? 75;
  const power = batter.ratings?.power ?? 74;

  // Probabilidad de hacer swing según zona y conteo
  let swingProb = plan.isStrike ? 0.76 : 0.26;
  if (state.strikes === 2 && plan.isStrike) swingProb = 0.94;
  if (state.balls === 3 && state.strikes === 0) swingProb = plan.isStrike ? 0.32 : 0.05;
  if (!plan.isStrike) {
    swingProb = Math.max(0.1, 0.34 - (vision - 70) * 0.006);
  }

  if (rand() > swingProb) {
    return evaluateTakePitch(plan);
  }

  const swingType: SwingType =
    state.strikes === 2 ? 'contact' : power >= 82 && rand() < 0.38 ? 'power' : 'normal';

  const skillFactor = clamp((vision + (batter.ratings?.contact ?? 75)) / 200, 0.45, 0.95);
  const pciSpread = (1 - skillFactor) * 0.55;
  const pciX = clamp(plan.finalX + (rand() * 2 - 1) * pciSpread, -1.2, 1.2);
  const pciY = clamp(plan.finalY + (rand() * 2 - 1) * pciSpread, -1.2, 1.2);
  const timingErrorMs = Math.round((rand() * 2 - 1) * (155 - skillFactor * 85));

  return evaluateSwing(plan, pciX, pciY, timingErrorMs, swingType, batter, pitcher, state, rand);
}
