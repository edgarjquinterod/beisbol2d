import type { BallLanding, BasesState, PlayLogEntry } from '../types/baseball';

export interface Point {
  x: number;
  y: number;
}

export type FielderRole = 'LF' | 'CF' | 'RF' | '3B' | 'SS' | '2B' | '1B';

export interface BallSegment {
  from: Point;
  to: Point;
  startMs: number;
  endMs: number;
  arcLift: number;
  isTrail?: boolean;
  kind: 'pitch' | 'hit' | 'throw';
}

export interface FielderMove {
  role: FielderRole;
  target: Point;
  startMs: number;
  arriveMs: number;
  isPrimary: boolean;
}

export interface PlayChoreography {
  totalDurationMs: number;
  ballSegments: BallSegment[];
  fielderMoves: FielderMove[];
  impactPoint: Point | null;
  impactMs: number;
  showContactFlash: boolean;
  showStrikeoutK: boolean;
  isHomeRun: boolean;
}

export const STADIUM_VIEWBOX = {
  width: 1200,
  height: 720,
} as const;

export const STADIUM_GEOM = {
  HOME: { x: 600, y: 646 },
  FIRST: { x: 726, y: 564 },
  SECOND: { x: 600, y: 482 },
  THIRD: { x: 474, y: 564 },
  MOUND: { x: 600, y: 568 },
  CATCHER_POS: { x: 600, y: 672 },
  LF_POLE: { x: 159, y: 359 },
  CF_WALL: { x: 600, y: 212 },
  RF_POLE: { x: 1041, y: 359 },
} as const;

export const FIELDER_HOME_POSITIONS: Record<FielderRole, Point> = {
  LF: { x: 342, y: 344 },
  CF: { x: 600, y: 304 },
  RF: { x: 858, y: 344 },
  '3B': { x: 466, y: 536 },
  SS: { x: 528, y: 474 },
  '2B': { x: 672, y: 474 },
  '1B': { x: 734, y: 536 },
};

export const FIELDER_ROLES: FielderRole[] = ['LF', 'CF', 'RF', '3B', 'SS', '2B', '1B'];

function clampCoord(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampLandingPoint(landing: BallLanding): Point {
  // Para cuadrangulares aseguramos trayectoria sobre o más allá de la barda del jardín
  const maxY = landing.code === 'HR' ? 195 : 620;
  return {
    x: clampCoord(Math.round(landing.x), 110, STADIUM_VIEWBOX.width - 110),
    y: clampCoord(Math.round(landing.y), 95, maxY),
  };
}

function pickNearestRole(pt: Point, candidates: FielderRole[]): FielderRole {
  let best = candidates[0];
  let bestDist = Infinity;
  for (const role of candidates) {
    const pos = FIELDER_HOME_POSITIONS[role];
    const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = role;
    }
  }
  return best;
}

function hashPlayVariant(play: PlayLogEntry): number {
  let sum = play.inning * 7 + play.outsAfter * 3;
  for (let i = 0; i < play.id.length; i++) {
    sum += play.id.charCodeAt(i);
  }
  return Math.abs(sum) % 3;
}

function scaleChoreographyCartoon(ch: PlayChoreography): PlayChoreography {
  const k = 0.78;
  return {
    ...ch,
    totalDurationMs: Math.max(320, Math.round(ch.totalDurationMs * k)),
    impactMs: Math.round(ch.impactMs * k),
    ballSegments: ch.ballSegments.map((s) => ({
      ...s,
      startMs: Math.round(s.startMs * k),
      endMs: Math.max(Math.round(s.startMs * k) + 100, Math.round(s.endMs * k)),
    })),
    fielderMoves: ch.fielderMoves.map((m) => ({
      ...m,
      startMs: Math.round(m.startMs * k),
      arriveMs: Math.max(Math.round(m.startMs * k) + 150, Math.round(m.arriveMs * k)),
    })),
  };
}

/**
 * Construye la coreografía determinista de pelota y movimientos de fildeadores
 * para cualquier jugada registrada en PlayLogEntry sobre el lienzo 1200x720.
 * Si recibe coordenadas reales de `BallLanding` (modo The Show), dirige la pelota
 * y al fildeador más cercano a esa ubicación exacta.
 */
export function buildPlayChoreography(
  play: PlayLogEntry,
  landing?: BallLanding | null,
  compactCartoon = false,
): PlayChoreography {
  const core = buildBasePlayChoreography(play, landing);
  return compactCartoon ? scaleChoreographyCartoon(core) : core;
}

function buildBasePlayChoreography(
  play: PlayLogEntry,
  landing?: BallLanding | null,
): PlayChoreography {
  const variant = hashPlayVariant(play);
  const landed = landing ? clampLandingPoint(landing) : null;
  const pitchSeg: BallSegment = {
    from: STADIUM_GEOM.MOUND,
    to: STADIUM_GEOM.HOME,
    startMs: 0,
    endMs: 220,
    arcLift: 6,
    kind: 'pitch',
  };

  switch (play.effectiveCode) {
    case 'SO':
      return {
        totalDurationMs: 480,
        ballSegments: [
          {
            from: STADIUM_GEOM.MOUND,
            to: STADIUM_GEOM.CATCHER_POS,
            startMs: 0,
            endMs: 280,
            arcLift: 6,
            kind: 'pitch',
          },
        ],
        fielderMoves: [],
        impactPoint: STADIUM_GEOM.CATCHER_POS,
        impactMs: 280,
        showContactFlash: false,
        showStrikeoutK: true,
        isHomeRun: false,
      };

    case 'BB':
    case 'HBP':
      return {
        totalDurationMs: 420,
        ballSegments: [
          {
            from: STADIUM_GEOM.MOUND,
            to: play.effectiveCode === 'HBP' ? { x: STADIUM_GEOM.HOME.x - 18, y: STADIUM_GEOM.HOME.y } : STADIUM_GEOM.CATCHER_POS,
            startMs: 0,
            endMs: 280,
            arcLift: 8,
            kind: 'pitch',
          },
        ],
        fielderMoves: [],
        impactPoint: null,
        impactMs: 280,
        showContactFlash: false,
        showStrikeoutK: false,
        isHomeRun: false,
      };

    case 'WP':
      return {
        totalDurationMs: 520,
        ballSegments: [
          {
            from: STADIUM_GEOM.MOUND,
            to: { x: STADIUM_GEOM.CATCHER_POS.x + (variant === 0 ? -34 : 34), y: STADIUM_GEOM.CATCHER_POS.y + 18 },
            startMs: 0,
            endMs: 360,
            arcLift: 12,
            isTrail: true,
            kind: 'pitch',
          },
        ],
        fielderMoves: [],
        impactPoint: null,
        impactMs: 360,
        showContactFlash: false,
        showStrikeoutK: false,
        isHomeRun: false,
      };

    case 'BUNT': {
      const buntTarget: Point = variant === 0 ? { x: 560, y: 598 } : { x: 640, y: 598 };
      const role: FielderRole = variant === 0 ? '3B' : '1B';
      return {
        totalDurationMs: 980,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: buntTarget,
            startMs: 220,
            endMs: 520,
            arcLift: 4,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: buntTarget,
            to: { x: 724, y: 562 },
            startMs: 560,
            endMs: 880,
            arcLift: 16,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role, target: buntTarget, startMs: 220, arriveMs: 520, isPrimary: true },
          { role: '1B', target: { x: 724, y: 562 }, startMs: 240, arriveMs: 620, isPrimary: false },
        ],
        impactPoint: buntTarget,
        impactMs: 520,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'ERR': {
      const errTarget: Point =
        variant === 0 ? { x: 518, y: 486 } : variant === 1 ? { x: 682, y: 486 } : { x: 472, y: 544 };
      const errRole: FielderRole = variant === 0 ? 'SS' : variant === 1 ? '2B' : '3B';
      return {
        totalDurationMs: 1120,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: errTarget,
            startMs: 220,
            endMs: 620,
            arcLift: 10,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: errTarget,
            to: { x: errTarget.x + 28, y: errTarget.y - 26 },
            startMs: 650,
            endMs: 960,
            arcLift: 14,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role: errRole, target: errTarget, startMs: 220, arriveMs: 620, isPrimary: true },
        ],
        impactPoint: errTarget,
        impactMs: 620,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'GO': {
      const groundTarget: Point =
        landed ??
        (variant === 0
          ? { x: 514, y: 492 }
          : variant === 1
            ? { x: 686, y: 492 }
            : { x: 462, y: 548 });
      const primaryRole: FielderRole = landed
        ? pickNearestRole(groundTarget, ['3B', 'SS', '2B', '1B'])
        : variant === 0
          ? 'SS'
          : variant === 1
            ? '2B'
            : '3B';
      const backupRole: FielderRole = groundTarget.x <= 600 ? 'LF' : 'RF';
      const backupTarget: Point =
        groundTarget.x <= 600 ? { x: 378, y: 382 } : { x: 822, y: 382 };

      return {
        totalDurationMs: 1180,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: groundTarget,
            startMs: 220,
            endMs: 640,
            arcLift: 4,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: groundTarget,
            to: { x: 724, y: 562 },
            startMs: 680,
            endMs: 1020,
            arcLift: 18,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role: primaryRole, target: groundTarget, startMs: 220, arriveMs: 640, isPrimary: true },
          { role: '1B', target: { x: 724, y: 562 }, startMs: 280, arriveMs: 680, isPrimary: false },
          { role: backupRole, target: backupTarget, startMs: 260, arriveMs: 760, isPrimary: false },
        ],
        impactPoint: groundTarget,
        impactMs: 640,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'DP': {
      const groundTarget: Point =
        landed ?? (variant !== 1 ? { x: 536, y: 486 } : { x: 664, y: 486 });
      const primaryRole: FielderRole = landed
        ? pickNearestRole(groundTarget, ['SS', '2B', '3B', '1B'])
        : variant !== 1
          ? 'SS'
          : '2B';
      const pivotRole: FielderRole = primaryRole === '2B' ? 'SS' : '2B';

      return {
        totalDurationMs: 1320,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: groundTarget,
            startMs: 220,
            endMs: 580,
            arcLift: 4,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: groundTarget,
            to: STADIUM_GEOM.SECOND,
            startMs: 610,
            endMs: 850,
            arcLift: 14,
            isTrail: true,
            kind: 'throw',
          },
          {
            from: STADIUM_GEOM.SECOND,
            to: { x: 724, y: 562 },
            startMs: 880,
            endMs: 1160,
            arcLift: 18,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role: primaryRole, target: groundTarget, startMs: 220, arriveMs: 580, isPrimary: true },
          { role: pivotRole, target: STADIUM_GEOM.SECOND, startMs: 240, arriveMs: 660, isPrimary: false },
          { role: '1B', target: { x: 724, y: 562 }, startMs: 280, arriveMs: 740, isPrimary: false },
        ],
        impactPoint: groundTarget,
        impactMs: 580,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'PO': {
      const popChoices: { role: FielderRole; target: Point }[] = [
        { role: 'SS', target: { x: 534, y: 496 } },
        { role: '2B', target: { x: 664, y: 496 } },
        { role: '3B', target: { x: 482, y: 552 } },
      ];
      const target = landed ?? popChoices[variant].target;
      const role = landed
        ? pickNearestRole(target, ['SS', '2B', '3B', '1B'])
        : popChoices[variant].role;
      return {
        totalDurationMs: 1060,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 920,
            arcLift: 135,
            isTrail: true,
            kind: 'hit',
          },
        ],
        fielderMoves: [
          { role, target, startMs: 240, arriveMs: 840, isPrimary: true },
        ],
        impactPoint: target,
        impactMs: 920,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'FO': {
      const flyChoices: {
        role: FielderRole;
        backup: FielderRole;
        target: Point;
        backupTarget: Point;
      }[] = [
        {
          role: 'LF',
          backup: 'CF',
          target: { x: 300, y: 315 },
          backupTarget: { x: 480, y: 295 },
        },
        {
          role: 'CF',
          backup: 'LF',
          target: { x: 600, y: 272 },
          backupTarget: { x: 412, y: 318 },
        },
        {
          role: 'RF',
          backup: 'CF',
          target: { x: 900, y: 315 },
          backupTarget: { x: 720, y: 295 },
        },
      ];
      const defaultPick = flyChoices[variant];
      const target = landed ?? defaultPick.target;
      const role = landed ? pickNearestRole(target, ['LF', 'CF', 'RF']) : defaultPick.role;
      const backup: FielderRole =
        role === 'CF' ? (target.x <= 600 ? 'LF' : 'RF') : 'CF';
      const backupTarget: Point =
        role === 'CF'
          ? target.x <= 600
            ? { x: 412, y: 318 }
            : { x: 788, y: 318 }
          : { x: target.x <= 600 ? 480 : 720, y: 295 };
      return {
        totalDurationMs: 1120,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 960,
            arcLift: 115,
            isTrail: true,
            kind: 'hit',
          },
        ],
        fielderMoves: [
          { role, target, startMs: 240, arriveMs: 900, isPrimary: true },
          { role: backup, target: backupTarget, startMs: 280, arriveMs: 900, isPrimary: false },
        ],
        impactPoint: target,
        impactMs: 960,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'SF': {
      const sfChoices: { role: FielderRole; cutoff: FielderRole; target: Point; cutoffPt: Point }[] = [
        {
          role: 'LF',
          cutoff: 'SS',
          target: { x: 328, y: 286 },
          cutoffPt: { x: 512, y: 472 },
        },
        {
          role: 'CF',
          cutoff: 'SS',
          target: { x: 600, y: 250 },
          cutoffPt: { x: 582, y: 468 },
        },
        {
          role: 'RF',
          cutoff: '2B',
          target: { x: 872, y: 286 },
          cutoffPt: { x: 688, y: 472 },
        },
      ];
      const pick = sfChoices[variant];
      const target = landed ?? pick.target;
      const role = landed ? pickNearestRole(target, ['LF', 'CF', 'RF']) : pick.role;
      const cutoff: FielderRole = target.x <= 600 ? 'SS' : '2B';
      const cutoffPt: Point =
        target.x <= 600 ? { x: 530, y: 470 } : { x: 680, y: 470 };
      return {
        totalDurationMs: 1460,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 940,
            arcLift: 118,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: target,
            to: { x: 600, y: 644 },
            startMs: 980,
            endMs: 1360,
            arcLift: 34,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role, target, startMs: 240, arriveMs: 900, isPrimary: true },
          { role: cutoff, target: cutoffPt, startMs: 320, arriveMs: 880, isPrimary: false },
        ],
        impactPoint: target,
        impactMs: 940,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case '1B': {
      const singleChoices: {
        role: FielderRole;
        cover: FielderRole;
        target: Point;
      }[] = [
        { role: 'LF', cover: 'SS', target: { x: 382, y: 392 } },
        { role: 'CF', cover: '2B', target: { x: 595, y: 368 } },
        { role: 'RF', cover: '2B', target: { x: 818, y: 392 } },
      ];
      const pick = singleChoices[variant];
      const target = landed ?? pick.target;
      const role = landed ? pickNearestRole(target, ['LF', 'CF', 'RF']) : pick.role;
      const cover: FielderRole = target.x <= 600 ? 'SS' : '2B';
      return {
        totalDurationMs: 1280,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 740,
            arcLift: 24,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: target,
            to: STADIUM_GEOM.SECOND,
            startMs: 800,
            endMs: 1180,
            arcLift: 26,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role, target, startMs: 240, arriveMs: 740, isPrimary: true },
          { role: cover, target: STADIUM_GEOM.SECOND, startMs: 300, arriveMs: 800, isPrimary: false },
        ],
        impactPoint: target,
        impactMs: 740,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case '2B': {
      const isLeftAlley = landed ? landed.x <= 600 : variant !== 2;
      const target: Point =
        landed ?? (isLeftAlley ? { x: 390, y: 258 } : { x: 810, y: 258 });
      const primary: FielderRole = landed
        ? pickNearestRole(target, ['LF', 'CF', 'RF'])
        : isLeftAlley
          ? 'LF'
          : 'RF';
      const backupTarget: Point = isLeftAlley ? { x: 458, y: 262 } : { x: 742, y: 262 };
      const cutoff: FielderRole = isLeftAlley ? 'SS' : '2B';
      const cutoffTarget: Point = isLeftAlley ? { x: 510, y: 422 } : { x: 690, y: 422 };

      return {
        totalDurationMs: 1450,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 880,
            arcLift: 58,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: target,
            to: STADIUM_GEOM.SECOND,
            startMs: 940,
            endMs: 1340,
            arcLift: 32,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role: primary, target, startMs: 240, arriveMs: 880, isPrimary: true },
          {
            role: primary === 'CF' ? (isLeftAlley ? 'LF' : 'RF') : 'CF',
            target: backupTarget,
            startMs: 260,
            arriveMs: 900,
            isPrimary: false,
          },
          { role: cutoff, target: cutoffTarget, startMs: 320, arriveMs: 900, isPrimary: false },
        ],
        impactPoint: target,
        impactMs: 880,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case '3B': {
      const isRightCorner = landed ? landed.x > 600 : variant !== 0;
      const target: Point =
        landed ?? (isRightCorner ? { x: 966, y: 344 } : { x: 234, y: 344 });
      const primary: FielderRole = landed
        ? pickNearestRole(target, ['LF', 'CF', 'RF'])
        : isRightCorner
          ? 'RF'
          : 'LF';
      const backupTarget: Point = isRightCorner ? { x: 790, y: 288 } : { x: 410, y: 288 };

      return {
        totalDurationMs: 1540,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 940,
            arcLift: 52,
            isTrail: true,
            kind: 'hit',
          },
          {
            from: target,
            to: STADIUM_GEOM.THIRD,
            startMs: 1000,
            endMs: 1440,
            arcLift: 36,
            isTrail: true,
            kind: 'throw',
          },
        ],
        fielderMoves: [
          { role: primary, target, startMs: 240, arriveMs: 940, isPrimary: true },
          {
            role: primary === 'CF' ? (isRightCorner ? 'RF' : 'LF') : 'CF',
            target: backupTarget,
            startMs: 260,
            arriveMs: 940,
            isPrimary: false,
          },
          { role: '3B', target: STADIUM_GEOM.THIRD, startMs: 340, arriveMs: 960, isPrimary: false },
        ],
        impactPoint: target,
        impactMs: 940,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: false,
      };
    }

    case 'HR': {
      const hrChoices: { target: Point; lf: Point; cf: Point; rf: Point }[] = [
        {
          target: { x: 275, y: 168 },
          lf: { x: 292, y: 286 },
          cf: { x: 545, y: 256 },
          rf: { x: 858, y: 318 },
        },
        {
          target: { x: 600, y: 118 },
          lf: { x: 356, y: 296 },
          cf: { x: 600, y: 242 },
          rf: { x: 844, y: 296 },
        },
        {
          target: { x: 925, y: 168 },
          lf: { x: 342, y: 318 },
          cf: { x: 655, y: 256 },
          rf: { x: 908, y: 286 },
        },
      ];
      const pick = hrChoices[variant];
      const target = landed ?? pick.target;
      const primaryRole = landed ? pickNearestRole(target, ['LF', 'CF', 'RF']) : (['LF', 'CF', 'RF'][variant] as FielderRole);
      return {
        totalDurationMs: 1320,
        ballSegments: [
          pitchSeg,
          {
            from: STADIUM_GEOM.HOME,
            to: target,
            startMs: 220,
            endMs: 1180,
            arcLift: 165,
            isTrail: true,
            kind: 'hit',
          },
        ],
        fielderMoves: [
          { role: 'LF', target: pick.lf, startMs: 260, arriveMs: 960, isPrimary: primaryRole === 'LF' },
          { role: 'CF', target: pick.cf, startMs: 260, arriveMs: 960, isPrimary: primaryRole === 'CF' },
          { role: 'RF', target: pick.rf, startMs: 260, arriveMs: 960, isPrimary: primaryRole === 'RF' },
        ],
        impactPoint: null,
        impactMs: 1180,
        showContactFlash: true,
        showStrikeoutK: false,
        isHomeRun: true,
      };
    }
  }
}

/**
 * Construye los waypoints reales por senderos de base para animar un corredor
 * desde su base previa hasta la base destino sin cruzar el montículo.
 */
export function buildRunnerWaypoints(
  playerId: string,
  prevBases: BasesState | undefined,
  destBase: 'first' | 'second' | 'third',
): Point[] {
  const destPoint =
    destBase === 'first'
      ? STADIUM_GEOM.FIRST
      : destBase === 'second'
        ? STADIUM_GEOM.SECOND
        : STADIUM_GEOM.THIRD;

  if (!prevBases) return [destPoint];

  let startIdx = 0; // 0: HOME, 1: 1B, 2: 2B, 3: 3B
  if (prevBases.first?.playerId === playerId) startIdx = 1;
  else if (prevBases.second?.playerId === playerId) startIdx = 2;
  else if (prevBases.third?.playerId === playerId) startIdx = 3;

  const destIdx = destBase === 'first' ? 1 : destBase === 'second' ? 2 : 3;
  if (startIdx >= destIdx) return [destPoint];

  const baseOrder: Point[] = [
    STADIUM_GEOM.HOME,
    STADIUM_GEOM.FIRST,
    STADIUM_GEOM.SECOND,
    STADIUM_GEOM.THIRD,
  ];
  return baseOrder.slice(startIdx, destIdx + 1);
}
