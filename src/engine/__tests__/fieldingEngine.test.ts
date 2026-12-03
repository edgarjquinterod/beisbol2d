import { describe, expect, it } from 'vitest';
import { getTeamById } from '../../data/leagueTeams';
import { createGame } from '../gameEngine';
import {
  computeBallArcProfile,
  computeLiveRunners,
  computePortraitCameraX,
  FIELD_GEOM,
  resolveFieldingPlay,
  sampleBallState,
  selectInitialFielder,
} from '../fieldingEngine';

function makeShowTestGame() {
  return createGame(getTeamById('tac'), getTeamById('cac'), {
    mode: 'ai',
    gameplayStyle: 'show',
    userSide: 'home',
    totalInnings: 9,
  });
}

describe('Motor de fildeo en tiempo real (fieldingEngine)', () => {
  it('calcula curva parabólica y posición en vuelo antes de tocar el suelo', () => {
    expect(FIELD_GEOM.HOME.x).toBe(600);
    const profile = computeBallArcProfile('FO', 28, 94, { x: 420, y: 310, code: 'FO' });
    expect(profile.isAirBall).toBe(true);
    expect(profile.hangTimeMs).toBeGreaterThan(1000);

    const mid = sampleBallState(profile, profile.hangTimeMs / 2);
    expect(mid.landed).toBe(false);
    expect(mid.z).toBeGreaterThan(50);

    const landed = sampleBallState(profile, profile.hangTimeMs + 100);
    expect(landed.landed).toBe(true);
  });

  it('elige automáticamente al fildeador más cercano según zona del batazo', () => {
    expect(selectInitialFielder({ x: 300, y: 240 }, true)).toBe('LF');
    expect(selectInitialFielder({ x: 890, y: 240 }, true)).toBe('RF');
    expect(selectInitialFielder({ x: 500, y: 365 }, false)).toBe('SS');
  });

  it('resuelve atrapada en el aire como FO, PO o SF con corredor en tercera', () => {
    const base = makeShowTestGame();
    const fo = resolveFieldingPlay({
      baseState: base,
      caughtInAir: true,
      isDivingCatch: false,
      catchPoint: { x: 600, y: 230 },
      pickupTimeMs: 1300,
      throwTarget: null,
      throwArriveMs: null,
      batterSpeedRating: 75,
    });
    expect(fo.code).toBe('FO');

    const withRunner3B = {
      ...base,
      bases: {
        ...base.bases,
        third: { playerId: 'r3', playerName: 'Corredor', playerNumber: 9 },
      },
    };
    const sf = resolveFieldingPlay({
      baseState: withRunner3B,
      caughtInAir: true,
      isDivingCatch: true,
      catchPoint: { x: 320, y: 240 },
      pickupTimeMs: 1400,
      throwTarget: null,
      throwArriveMs: null,
      batterSpeedRating: 75,
    });
    expect(sf.code).toBe('SF');
    expect(sf.isDivingCatch).toBe(true);

    const po = resolveFieldingPlay({
      baseState: base,
      caughtInAir: true,
      isDivingCatch: false,
      catchPoint: { x: 510, y: 390 },
      pickupTimeMs: 1200,
      throwTarget: null,
      throwArriveMs: null,
      batterSpeedRating: 75,
    });
    expect(po.code).toBe('PO');
  });

  it('resuelve roletazo con out en 1B, Doble Play 6-4-3 y hit cuando el tiro llega tarde', () => {
    const base = makeShowTestGame();

    const go = resolveFieldingPlay({
      baseState: base,
      caughtInAir: false,
      isDivingCatch: false,
      catchPoint: { x: 495, y: 375 },
      pickupTimeMs: 1200,
      throwTarget: 'first',
      throwArriveMs: 2100,
      batterSpeedRating: 74,
    });
    expect(go.code).toBe('GO');

    const withRunner1B = {
      ...base,
      bases: {
        ...base.bases,
        first: { playerId: 'r1', playerName: 'Corredor 1', playerNumber: 12 },
      },
    };
    const dp = resolveFieldingPlay({
      baseState: withRunner1B,
      caughtInAir: false,
      isDivingCatch: false,
      catchPoint: { x: 510, y: 370 },
      pickupTimeMs: 1100,
      throwTarget: 'second',
      throwArriveMs: 1950,
      batterSpeedRating: 74,
    });
    expect(dp.code).toBe('DP');
    expect(dp.isDoublePlay).toBe(true);

    const hit = resolveFieldingPlay({
      baseState: base,
      caughtInAir: false,
      isDivingCatch: false,
      catchPoint: { x: 600, y: 225 },
      pickupTimeMs: 2400,
      throwTarget: 'first',
      throwArriveMs: 4100,
      batterSpeedRating: 82,
    });
    expect(['1B', '2B', '3B']).toContain(hit.code);
  });

  it('calcula y acota el paneo horizontal de cámara portrait dentro del campo 1200x720', () => {
    expect(computePortraitCameraX(600)).toBe(330);
    expect(computePortraitCameraX(100)).toBe(0);
    expect(computePortraitCameraX(1100)).toBe(660);
  });

  it('muestra y anima al bateador junto con todos los corredores previos en 1B, 2B y 3B', () => {
    const base = makeShowTestGame();
    const basesLoaded = {
      ...base,
      outs: 1,
      bases: {
        first: { playerId: 'p1', playerName: 'Corredor 1B', playerNumber: 11 },
        second: { playerId: 'p2', playerName: 'Corredor 2B', playerNumber: 22 },
        third: { playerId: 'p3', playerName: 'Corredor 3B', playerNumber: 33 },
      },
    };

    const flyEarly = computeLiveRunners({
      baseState: basesLoaded,
      batterId: 'b9',
      batterNumber: 99,
      batterSpeed: 75,
      elapsedMs: 900,
      isAirBall: true,
      ballLanded: false,
      hangTimeMs: 1800,
      expectedCode: 'FO',
    });
    expect(flyEarly).toHaveLength(4);
    expect(flyEarly.map((r) => r.playerNumber)).toEqual([33, 22, 11, 99]);

    const r3 = flyEarly.find((r) => r.fromBase === 'third')!;
    expect(r3.pos).toEqual(FIELD_GEOM.THIRD);
    const r1 = flyEarly.find((r) => r.fromBase === 'first')!;
    expect(r1.pos.x).toBeLessThan(FIELD_GEOM.FIRST.x);
    expect(r1.pos.y).toBeLessThan(FIELD_GEOM.FIRST.y);

    const doubleLate = computeLiveRunners({
      baseState: basesLoaded,
      batterId: 'b9',
      batterNumber: 99,
      batterSpeed: 80,
      elapsedMs: 6500,
      isAirBall: true,
      ballLanded: true,
      hangTimeMs: 1500,
      expectedCode: '2B',
    });
    const scoredR3 = doubleLate.find((r) => r.fromBase === 'third')!;
    expect(scoredR3.scored).toBe(true);
    expect(scoredR3.pos).toEqual(FIELD_GEOM.HOME);
  });
});
