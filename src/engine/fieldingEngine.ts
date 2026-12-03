import type {
  BallLanding,
  GameState,
  OutcomeCode,
  PitchFeedback,
} from '../types/baseball';
import type { FielderRole, Point } from '../utils/playChoreography';

export type BaseTarget = 'first' | 'second' | 'third' | 'home';

export interface PendingFieldingPlay {
  baseState: GameState;
  feedback: PitchFeedback;
  landing: BallLanding;
  expectedCode: OutcomeCode;
  userIsFielding: boolean;
}

export interface LiveFieldingOutcome {
  code: OutcomeCode;
  finalLanding: BallLanding;
  playSummary: string;
  isDivingCatch: boolean;
  isDoublePlay: boolean;
}

export interface BallArcProfile {
  start: Point;
  land: Point;
  rollEnd: Point;
  isAirBall: boolean;
  hangTimeMs: number;
  peakHeightPx: number;
  rollDurationMs: number;
}

export interface BallFrameSample {
  x: number;
  y: number;
  z: number;
  landed: boolean;
  finishedRoll: boolean;
}

// Coordenadas calibradas sobre public/art/anime-stadium-field.png (viewBox 1200x720)
export const FIELD_GEOM = {
  HOME: { x: 600, y: 646 },
  FIRST: { x: 876, y: 454 },
  SECOND: { x: 600, y: 360 },
  THIRD: { x: 324, y: 454 },
  MOUND: { x: 600, y: 468 },
  OUTFIELD_WALL_Y: 184,
} as const;

export const FIELD_INITIAL_POSITIONS: Record<FielderRole, Point> = {
  LF: { x: 318, y: 242 },
  CF: { x: 600, y: 206 },
  RF: { x: 882, y: 242 },
  '3B': { x: 346, y: 424 },
  SS: { x: 494, y: 356 },
  '2B': { x: 706, y: 356 },
  '1B': { x: 854, y: 424 },
};

export const ALL_FIELDER_ROLES: FielderRole[] = ['LF', 'CF', 'RF', '3B', 'SS', '2B', '1B'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getBasePoint(base: BaseTarget): Point {
  if (base === 'first') return FIELD_GEOM.FIRST;
  if (base === 'second') return FIELD_GEOM.SECOND;
  if (base === 'third') return FIELD_GEOM.THIRD;
  return FIELD_GEOM.HOME;
}

export function clampFieldCoord(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Calcula la coordenada X de origen para la cámara vertical en modo portrait (540x720)
 * manteniendo el foco centrado y acotado dentro del lienzo 1200x720 del estadio.
 */
export function computePortraitCameraX(
  focusX: number,
  camWidth = 540,
  fieldWidth = 1200,
): number {
  return clampFieldCoord(focusX - camWidth / 2, 0, Math.max(0, fieldWidth - camWidth));
}

/**
 * Mapea un aterrizaje de showEngine (672 - radius) a coordenadas reales sobre el estadio aéreo 1200x720.
 */
export function mapHitLandingToField(
  landing: BallLanding,
  expectedCode: OutcomeCode,
): Point {
  const dx = landing.x - 600;
  const sprayAngle = Math.atan2(dx, Math.max(40, 672 - landing.y));
  const clampedAngle = clamp(sprayAngle, -0.66, 0.66);

  let depth = 250;
  if (expectedCode === 'GO' || expectedCode === 'DP') {
    depth = 175;
  } else if (expectedCode === 'PO') {
    depth = 150;
  } else if (expectedCode === '1B') {
    depth = 328;
  } else if (expectedCode === 'FO' || expectedCode === 'SF') {
    depth = 398;
  } else if (expectedCode === '2B') {
    depth = 428;
  } else if (expectedCode === '3B') {
    depth = 452;
  }

  const x = clamp(Math.round(FIELD_GEOM.HOME.x + Math.sin(clampedAngle) * depth * 1.12), 140, 1060);
  const y = clamp(Math.round(FIELD_GEOM.HOME.y - Math.cos(clampedAngle) * depth), 192, 540);
  return { x, y };
}

/**
 * Calcula la curva parabólica de vuelo (elevado vs roletazo) y el rodado posterior si bota en el césped.
 */
export function computeBallArcProfile(
  expectedCode: OutcomeCode,
  launchAngle: number | null,
  exitVelo: number | null,
  rawLanding: BallLanding,
): BallArcProfile {
  const land = mapHitLandingToField(rawLanding, expectedCode);
  const angle = launchAngle ?? (expectedCode === 'GO' || expectedCode === 'DP' ? -2 : 22);
  const velo = exitVelo ?? 90;

  const isGrounder = expectedCode === 'GO' || expectedCode === 'DP' || angle < 6;
  const isAirBall = !isGrounder && expectedCode !== '1B';

  if (isGrounder) {
    const hangTimeMs = clamp(Math.round(520 - (velo - 75) * 4), 340, 620);
    const vx = land.x - FIELD_GEOM.HOME.x;
    const vy = land.y - FIELD_GEOM.HOME.y;
    const len = Math.max(1, Math.hypot(vx, vy));
    const rollEnd = {
      x: clamp(Math.round(land.x + (vx / len) * 145), 140, 1060),
      y: clamp(Math.round(land.y + (vy / len) * 145), 210, 560),
    };
    return {
      start: FIELD_GEOM.HOME,
      land,
      rollEnd,
      isAirBall: false,
      hangTimeMs,
      peakHeightPx: 14,
      rollDurationMs: 920,
    };
  }

  const isHighPopup = expectedCode === 'PO' || angle >= 42;
  const hangTimeMs = isHighPopup
    ? clamp(Math.round(1650 + angle * 8), 1600, 2150)
    : expectedCode === '1B'
      ? clamp(Math.round(820 - (velo - 85) * 5), 620, 960)
      : clamp(Math.round(1380 + (angle - 18) * 18), 1180, 1950);

  const peakHeightPx = isHighPopup ? 132 : expectedCode === '1B' ? 32 : 94;

  const vx = land.x - FIELD_GEOM.HOME.x;
  const vy = land.y - FIELD_GEOM.HOME.y;
  const len = Math.max(1, Math.hypot(vx, vy));
  const rollDist = expectedCode === '1B' ? 75 : 58;
  const rollEnd = {
    x: clamp(Math.round(land.x + (vx / len) * rollDist), 120, 1080),
    y: clamp(Math.round(land.y + (vy / len) * rollDist), 192, 540),
  };

  return {
    start: FIELD_GEOM.HOME,
    land,
    rollEnd,
    isAirBall,
    hangTimeMs,
    peakHeightPx,
    rollDurationMs: 740,
  };
}

/**
 * Muestra la posición 3D (x, y en pasto, altura z) de la pelota en cualquier milisegundo `elapsedMs`.
 */
export function sampleBallState(profile: BallArcProfile, elapsedMs: number): BallFrameSample {
  if (elapsedMs <= profile.hangTimeMs) {
    const t = clamp(elapsedMs / Math.max(1, profile.hangTimeMs), 0, 1);
    const x = profile.start.x + (profile.land.x - profile.start.x) * t;
    const y = profile.start.y + (profile.land.y - profile.start.y) * t;
    const z = Math.sin(t * Math.PI) * profile.peakHeightPx;
    return { x, y, z, landed: false, finishedRoll: false };
  }

  const rollElapsed = elapsedMs - profile.hangTimeMs;
  const rt = clamp(rollElapsed / Math.max(1, profile.rollDurationMs), 0, 1);
  const ease = 1 - Math.pow(1 - rt, 2);
  const x = profile.land.x + (profile.rollEnd.x - profile.land.x) * ease;
  const y = profile.land.y + (profile.rollEnd.y - profile.land.y) * ease;
  const bounceZ = rt < 0.4 ? Math.sin((rt / 0.4) * Math.PI) * 10 : 0;
  return {
    x,
    y,
    z: bounceZ,
    landed: true,
    finishedRoll: rt >= 1,
  };
}

/**
 * Selecciona automáticamente al fildeador inicial más apto para perseguir el batazo.
 */
export function selectInitialFielder(target: Point, isAirBall: boolean): FielderRole {
  const candidates: FielderRole[] =
    isAirBall && target.y < 330
      ? ['LF', 'CF', 'RF']
      : target.y >= 340
        ? ['3B', 'SS', '2B', '1B']
        : ALL_FIELDER_ROLES;

  let best = candidates[0];
  let bestDist = Infinity;
  for (const role of candidates) {
    const pos = FIELD_INITIAL_POSITIONS[role];
    const dist = Math.hypot(target.x - pos.x, target.y - pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = role;
    }
  }
  return best;
}

export interface ResolveFieldingParams {
  baseState: GameState;
  caughtInAir: boolean;
  isDivingCatch: boolean;
  catchPoint: Point;
  pickupTimeMs: number | null;
  throwTarget: BaseTarget | null;
  throwArriveMs: number | null;
  batterSpeedRating: number;
}

/**
 * Calcula los milisegundos que tarda el bateador en alcanzar 1B, 2B y 3B según su velocidad.
 */
export function getBatterBaseTimesMs(speedRating: number): {
  firstMs: number;
  secondMs: number;
  thirdMs: number;
} {
  const sp = clamp(speedRating, 50, 99);
  const firstMs = Math.round(3750 - ((sp - 50) / 49) * 650); // 3.75s..3.10s
  return {
    firstMs,
    secondMs: Math.round(firstMs * 2.04),
    thirdMs: Math.round(firstMs * 3.06),
  };
}

export interface LiveRunnerVisual {
  id: string;
  playerNumber: number;
  fromBase: 'home' | 'first' | 'second' | 'third';
  pos: Point;
  isBatter: boolean;
  scored: boolean;
}

function interpolateBasePath(points: readonly Point[], progressBases: number): Point {
  if (points.length === 0) return FIELD_GEOM.HOME;
  if (points.length === 1) return points[0];
  const clamped = clamp(progressBases, 0, points.length - 1);
  const segIdx = Math.min(points.length - 2, Math.floor(clamped));
  const localT = clamped - segIdx;
  const a = points[segIdx];
  const b = points[segIdx + 1];
  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
  };
}

/**
 * Calcula las posiciones instantáneas en vivo del bateador y de todos los corredores
 * que ya estaban en base (1B, 2B, 3B) durante la jugada defensiva.
 */
export function computeLiveRunners(params: {
  baseState: GameState;
  batterId: string;
  batterNumber: number;
  batterSpeed: number;
  elapsedMs: number;
  isAirBall: boolean;
  ballLanded: boolean;
  hangTimeMs: number;
  expectedCode: OutcomeCode;
}): LiveRunnerVisual[] {
  const {
    baseState,
    batterId,
    batterNumber,
    batterSpeed,
    elapsedMs,
    isAirBall,
    ballLanded,
    hangTimeMs,
    expectedCode,
  } = params;

  const legMs = getBatterBaseTimesMs(batterSpeed).firstMs;
  const runnerLegMs = Math.round(legMs * 0.96);
  const isHit = expectedCode === '1B' || expectedCode === '2B' || expectedCode === '3B';
  const results: LiveRunnerVisual[] = [];

  const thirdRunner = baseState.bases.third;
  if (thirdRunner) {
    const path = [FIELD_GEOM.THIRD, FIELD_GEOM.HOME] as const;
    const isForced = Boolean(baseState.bases.first && baseState.bases.second);
    let progress = 0;
    if (isAirBall && !ballLanded && baseState.outs < 2) {
      progress = 0;
    } else if (isHit || isForced || baseState.outs >= 2) {
      const runMs =
        isAirBall && baseState.outs < 2 ? Math.max(0, elapsedMs - hangTimeMs) : elapsedMs;
      progress = Math.min(1, runMs / runnerLegMs);
    } else {
      progress = Math.min(0.32, elapsedMs / runnerLegMs);
    }
    const pos = interpolateBasePath(path, progress);
    const scored =
      Math.hypot(pos.x - FIELD_GEOM.HOME.x, pos.y - FIELD_GEOM.HOME.y) <= 2;
    results.push({
      id: `3b-${thirdRunner.playerId}`,
      playerNumber: thirdRunner.playerNumber,
      fromBase: 'third',
      pos,
      isBatter: false,
      scored,
    });
  }

  const secondRunner = baseState.bases.second;
  if (secondRunner) {
    const path = [FIELD_GEOM.SECOND, FIELD_GEOM.THIRD, FIELD_GEOM.HOME] as const;
    const isForced = Boolean(baseState.bases.first);
    let progress = 0;
    if (isAirBall && !ballLanded && baseState.outs < 2) {
      progress = Math.min(0.2, elapsedMs / runnerLegMs);
    } else if (isHit || isForced || baseState.outs >= 2) {
      const maxBases = expectedCode === '2B' || expectedCode === '3B' ? 2 : 1;
      if (isAirBall && baseState.outs < 2) {
        progress = Math.min(maxBases, 0.2 + Math.max(0, elapsedMs - hangTimeMs) / runnerLegMs);
      } else {
        progress = Math.min(maxBases, elapsedMs / runnerLegMs);
      }
    } else {
      progress = Math.min(0.35, elapsedMs / runnerLegMs);
    }
    const pos = interpolateBasePath(path, progress);
    const scored =
      Math.hypot(pos.x - FIELD_GEOM.HOME.x, pos.y - FIELD_GEOM.HOME.y) <= 2;
    results.push({
      id: `2b-${secondRunner.playerId}`,
      playerNumber: secondRunner.playerNumber,
      fromBase: 'second',
      pos,
      isBatter: false,
      scored,
    });
  }

  const firstRunner = baseState.bases.first;
  if (firstRunner) {
    const path = [
      FIELD_GEOM.FIRST,
      FIELD_GEOM.SECOND,
      FIELD_GEOM.THIRD,
      FIELD_GEOM.HOME,
    ] as const;
    let progress = 0;
    if (isAirBall && !ballLanded && baseState.outs < 2) {
      progress = Math.min(0.38, elapsedMs / runnerLegMs);
    } else {
      const maxBases = expectedCode === '3B' ? 3 : expectedCode === '2B' ? 2 : 1;
      if (isAirBall && baseState.outs < 2) {
        progress = Math.min(maxBases, 0.38 + Math.max(0, elapsedMs - hangTimeMs) / runnerLegMs);
      } else {
        progress = Math.min(maxBases, elapsedMs / runnerLegMs);
      }
    }
    const pos = interpolateBasePath(path, progress);
    const scored =
      Math.hypot(pos.x - FIELD_GEOM.HOME.x, pos.y - FIELD_GEOM.HOME.y) <= 2;
    results.push({
      id: `1b-${firstRunner.playerId}`,
      playerNumber: firstRunner.playerNumber,
      fromBase: 'first',
      pos,
      isBatter: false,
      scored,
    });
  }

  const batterPath = [
    FIELD_GEOM.HOME,
    FIELD_GEOM.FIRST,
    FIELD_GEOM.SECOND,
    FIELD_GEOM.THIRD,
  ] as const;
  const maxBatterBases = expectedCode === '3B' ? 3 : expectedCode === '2B' ? 2 : 1;
  const batterProgress = Math.min(maxBatterBases, elapsedMs / legMs);
  results.push({
    id: `bat-${batterId}`,
    playerNumber: batterNumber,
    fromBase: 'home',
    pos: interpolateBasePath(batterPath, batterProgress),
    isBatter: true,
    scored: false,
  });

  return results;
}

/**
 * Resuelve determinísticamente el resultado oficial (OutcomeCode) de una jugada fildeada.
 */
export function resolveFieldingPlay(params: ResolveFieldingParams): LiveFieldingOutcome {
  const {
    baseState,
    caughtInAir,
    isDivingCatch,
    catchPoint,
    throwTarget,
    throwArriveMs,
    batterSpeedRating,
  } = params;

  const finalLanding: BallLanding = {
    x: Math.round(catchPoint.x),
    y: Math.round(catchPoint.y),
    code: 'FO',
  };

  if (caughtInAir) {
    const isInfieldPopup = catchPoint.y >= 340;
    let code: OutcomeCode = isInfieldPopup ? 'PO' : 'FO';
    if (!isInfieldPopup && baseState.bases.third && baseState.outs < 2) {
      code = 'SF';
    }
    return {
      code,
      finalLanding: { ...finalLanding, code },
      playSummary: isDivingCatch
        ? '¡ATRAPADA DE CABEZA ESPECTACULAR!'
        : code === 'SF'
          ? 'Elevado de sacrificio atrapado en el jardín'
          : code === 'PO'
            ? 'Elevado al cuadro dominado'
            : 'Atrapada segura en los jardines',
      isDivingCatch,
      isDoublePlay: false,
    };
  }

  const times = getBatterBaseTimesMs(batterSpeedRating);
  const arrive = throwArriveMs ?? Infinity;

  // Tiro a 2B con corredor forzado en 1B y menos de 2 outs -> opción real de Doble Play 6-4-3 / 4-6-3
  if (throwTarget === 'second' && baseState.bases.first && baseState.outs < 2) {
    const forceSecondMs = times.firstMs - 80;
    if (arrive <= forceSecondMs) {
      const relayToFirstMs = arrive + 680;
      if (relayToFirstMs <= times.firstMs + 80) {
        return {
          code: 'DP',
          finalLanding: { ...finalLanding, code: 'DP' },
          playSummary: '¡DOBLE PLAY DE LIBRO POR LA VÍA RÁPIDA!',
          isDivingCatch: false,
          isDoublePlay: true,
        };
      }
      return {
        code: 'GO',
        finalLanding: { ...finalLanding, code: 'GO' },
        playSummary: 'Out forzado en la intermedia',
        isDivingCatch: false,
        isDoublePlay: false,
      };
    }
  }

  // Tiro directo a 1B para sacar al bateador-corredor
  if (throwTarget === 'first' && arrive <= times.firstMs + 60) {
    return {
      code: 'GO',
      finalLanding: { ...finalLanding, code: 'GO' },
      playSummary: '¡Tiro certero a primera! Out en la inicial.',
      isDivingCatch: false,
      isDoublePlay: false,
    };
  }

  // Tiro a 3B o Home cuando hay corredores adelantados
  if (throwTarget === 'third' && baseState.bases.second && arrive <= times.firstMs - 40) {
    return {
      code: 'GO',
      finalLanding: { ...finalLanding, code: 'GO' },
      playSummary: '¡Out en tercera base en jugada de selección!',
      isDivingCatch: false,
      isDoublePlay: false,
    };
  }

  if (throwTarget === 'home' && baseState.bases.third && arrive <= times.firstMs - 20) {
    return {
      code: 'GO',
      finalLanding: { ...finalLanding, code: 'GO' },
      playSummary: '¡DISPARO AL PLATO! Puesto out en Home.',
      isDivingCatch: false,
      isDoublePlay: false,
    };
  }

  // Si no hubo out a tiempo, determinamos el alcance máximo del batazo según cuánto tardó el tiro/defensa
  const resolveTime = Number.isFinite(arrive) ? arrive : (params.pickupTimeMs ?? 4500) + 750;
  let hitCode: OutcomeCode = '1B';
  if (resolveTime >= times.thirdMs - 180) {
    hitCode = '3B';
  } else if (resolveTime >= times.secondMs - 140 || catchPoint.y < 236) {
    hitCode = '2B';
  }

  return {
    code: hitCode,
    finalLanding: { ...finalLanding, code: hitCode },
    playSummary:
      hitCode === '3B'
        ? '¡Batazo hasta lo profundo! Triple imparable.'
        : hitCode === '2B'
          ? '¡Contra la barda o el hueco! Doblete limpio.'
          : 'Imparable al diamante. Bateador quieto en primera.',
    isDivingCatch: false,
    isDoublePlay: false,
  };
}
