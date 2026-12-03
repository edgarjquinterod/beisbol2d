import { describe, expect, it } from 'vitest';
import { DICE_TABLE } from '../../data/diceTable';
import type { OutcomeCode, PlayLogEntry } from '../../types/baseball';
import {
  buildPlayChoreography,
  buildRunnerWaypoints,
  STADIUM_GEOM,
  STADIUM_VIEWBOX,
} from '../playChoreography';

function makePlay(effectiveCode: OutcomeCode, d1 = 2, d2 = 3): PlayLogEntry {
  return {
    id: 'play-test',
    inning: 1,
    half: 'top',
    battingTeamId: 'cul',
    batterId: 'cul-b1',
    batterName: 'Jairo Beltrán',
    batterNumber: 3,
    pitcherId: 'hmo-p1',
    pitcherName: 'Rodrigo Encinas',
    d1,
    d2,
    outcome: DICE_TABLE[0],
    effectiveCode,
    runsScored: 0,
    rbi: 0,
    outsAfter: 1,
    description: 'Jugada de prueba',
    isWalkOff: false,
  };
}

describe('Coreografía y proporciones del estadio 1200x720', () => {
  it('mantiene líneas de foul exactamente colineales entre Home, 1B/3B y postes 325', () => {
    const crossRight =
      (STADIUM_GEOM.FIRST.x - STADIUM_GEOM.HOME.x) *
        (STADIUM_GEOM.RF_POLE.y - STADIUM_GEOM.HOME.y) -
      (STADIUM_GEOM.FIRST.y - STADIUM_GEOM.HOME.y) *
        (STADIUM_GEOM.RF_POLE.x - STADIUM_GEOM.HOME.x);
    const crossLeft =
      (STADIUM_GEOM.THIRD.x - STADIUM_GEOM.HOME.x) *
        (STADIUM_GEOM.LF_POLE.y - STADIUM_GEOM.HOME.y) -
      (STADIUM_GEOM.THIRD.y - STADIUM_GEOM.HOME.y) *
        (STADIUM_GEOM.LF_POLE.x - STADIUM_GEOM.HOME.x);
    expect(crossRight).toBe(0);
    expect(crossLeft).toBe(0);
  });

  it('genera coreografías válidas dentro del viewBox para los 11 OutcomeCode', () => {
    const allCodes: OutcomeCode[] = [
      'HR',
      '3B',
      '2B',
      '1B',
      'BB',
      'SO',
      'GO',
      'FO',
      'PO',
      'DP',
      'SF',
    ];
    for (const code of allCodes) {
      const ch = buildPlayChoreography(makePlay(code));
      expect(ch.totalDurationMs).toBeGreaterThan(0);
      expect(ch.ballSegments.length).toBeGreaterThanOrEqual(1);
      for (const seg of ch.ballSegments) {
        expect(seg.from.x).toBeGreaterThanOrEqual(0);
        expect(seg.from.x).toBeLessThanOrEqual(STADIUM_VIEWBOX.width);
        expect(seg.to.x).toBeGreaterThanOrEqual(0);
        expect(seg.to.x).toBeLessThanOrEqual(STADIUM_VIEWBOX.width);
        expect(seg.to.y).toBeGreaterThanOrEqual(0);
        expect(seg.to.y).toBeLessThanOrEqual(STADIUM_VIEWBOX.height);
      }
      if (code !== 'SO' && code !== 'BB') {
        expect(ch.fielderMoves.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('genera relevo completo (4 segmentos y pivote + 1B) en Doble Play y waypoints por senderos', () => {
    const dp = buildPlayChoreography(makePlay('DP', 2, 2));
    expect(dp.ballSegments).toHaveLength(4);
    const roles = dp.fielderMoves.map((m) => m.role);
    expect(roles).toContain('1B');
    expect(roles.some((r) => r === 'SS' || r === '2B')).toBe(true);

    const wp = buildRunnerWaypoints(
      'cul-b1',
      { first: { playerId: 'cul-b1', playerName: 'Jairo Beltrán', playerNumber: 3 }, second: null, third: null },
      'third',
    );
    expect(wp).toEqual([STADIUM_GEOM.FIRST, STADIUM_GEOM.SECOND, STADIUM_GEOM.THIRD]);
  });

  it('usa las coordenadas reales de BallLanding en modo The Show y asigna al fildeador más cercano', () => {
    const leftFieldSingle = buildPlayChoreography(makePlay('1B'), {
      x: 345,
      y: 365,
      code: '1B',
    });
    expect(leftFieldSingle.impactPoint).toEqual({ x: 345, y: 365 });
    expect(leftFieldSingle.fielderMoves[0].role).toBe('LF');

    const rightFieldFly = buildPlayChoreography(makePlay('FO'), {
      x: 880,
      y: 310,
      code: 'FO',
    });
    expect(rightFieldFly.impactPoint).toEqual({ x: 880, y: 310 });
    expect(rightFieldFly.fielderMoves[0].role).toBe('RF');
  });
});
