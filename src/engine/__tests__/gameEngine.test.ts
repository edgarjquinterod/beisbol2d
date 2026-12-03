import { describe, expect, it } from 'vitest';
import { getTeamById, LEAGUE_TEAMS } from '../../data/leagueTeams';
import type { OutcomeCode } from '../../types/baseball';
import { contrastRatio, getContrastTextColor } from '../../utils/colors';
import { simulateFullGame } from '../cardEngine';
import {
  applyOutcomeCode,
  changePitcher,
  createGame,
  getAvailableRelievers,
  getGameMvp,
  makeSyntheticOutcome,
} from '../gameEngine';

function playCode(state: ReturnType<typeof createGame>, code: OutcomeCode) {
  return applyOutcomeCode(state, code, {
    outcome: makeSyntheticOutcome(code),
    cardTag: code,
  });
}

describe('Motor de reglas de béisbol (Liga del Barrio)', () => {
  const away = getTeamById('tac');
  const home = getTeamById('cac');

  it('avanza corredores correctamente en 1B, 2B, 3B, HR y BB (solo forzados)', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });

    // Sencillo -> corredor en 1ª
    g = playCode(g, '1B').nextState;
    expect(g.bases.first?.playerId).toBe(away.lineup[0].id);
    expect(g.bases.second).toBeNull();

    // Base por bolas -> corredor forzado a 2ª
    g = playCode(g, 'BB').nextState;
    expect(g.bases.first?.playerId).toBe(away.lineup[1].id);
    expect(g.bases.second?.playerId).toBe(away.lineup[0].id);

    // Doble -> corredor en 1ª avanza a 3ª y corredor en 2ª anota
    g = playCode(g, '2B').nextState;
    expect(g.away.runs).toBe(1);
    expect(g.bases.first).toBeNull();
    expect(g.bases.second?.playerId).toBe(away.lineup[2].id);
    expect(g.bases.third?.playerId).toBe(away.lineup[1].id);

    // BB con corredor en 2ª y 3ª (1ª vacía) -> NO fuerza avance de 2ª ni 3ª
    g = playCode(g, 'BB').nextState;
    expect(g.away.runs).toBe(1);
    expect(g.bases.first?.playerId).toBe(away.lineup[3].id);
    expect(g.bases.second?.playerId).toBe(away.lineup[2].id);
    expect(g.bases.third?.playerId).toBe(away.lineup[1].id);

    // BB con bases llenas -> anota 1 carrera forzada
    g = playCode(g, 'BB').nextState;
    expect(g.away.runs).toBe(2);

    // Home Run con bases llenas (Grand Slam) -> anotan 4
    g = playCode(g, 'HR').nextState;
    expect(g.away.runs).toBe(6);
    expect(g.bases.first).toBeNull();
    expect(g.bases.second).toBeNull();
    expect(g.bases.third).toBeNull();
  });

  it('maneja Doble Play (DP) con corredor en 1ª vs sin corredor en 1ª', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    const dpAsGo = playCode(g, 'DP');
    expect(dpAsGo.playEvent.effectiveCode).toBe('GO');
    expect(dpAsGo.nextState.outs).toBe(1);

    g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = playCode(g, '1B').nextState;
    const realDp = playCode(g, 'DP');
    expect(realDp.playEvent.effectiveCode).toBe('DP');
    expect(realDp.nextState.outs).toBe(2);
    expect(realDp.nextState.bases.first).toBeNull();
  });

  it('en DP con 0 outs anota 3ª sin RBI, avanza 2ª a 3ª y detecta Walk-Off si rompe empate', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    for (let i = 0; i < 15; i++) {
      g = playCode(g, 'SO').nextState; // Llega a baja 3ª 0-0 con 0 outs
    }
    g = playCode(g, '1B').nextState;
    g = playCode(g, '1B').nextState;
    g = playCode(g, '1B').nextState;
    expect(g.bases.third).not.toBeNull();
    expect(g.bases.second).not.toBeNull();
    expect(g.bases.first).not.toBeNull();

    const dpWalkOff = playCode(g, 'DP');
    expect(dpWalkOff.playEvent.effectiveCode).toBe('DP');
    expect(dpWalkOff.playEvent.runsScored).toBe(1);
    expect(dpWalkOff.playEvent.rbi).toBe(0);
    expect(dpWalkOff.nextState.isFinished).toBe(true);
    expect(dpWalkOff.nextState.isWalkOff).toBe(true);
    expect(dpWalkOff.playEvent.description).toContain('WALK-OFF');
  });

  it('en DP con 1 out y corredor en 3ª cierra la entrada sin anotar carrera', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = playCode(g, '3B').nextState; // 3ª
    g = playCode(g, 'BB').nextState; // 1ª y 3ª
    g = playCode(g, 'SO').nextState; // 1 out
    const dpClose = playCode(g, 'DP');
    expect(dpClose.playEvent.effectiveCode).toBe('DP');
    expect(dpClose.playEvent.runsScored).toBe(0);
    expect(dpClose.nextState.away.runs).toBe(0);
    expect(dpClose.nextState.half).toBe('bottom');
    expect(dpClose.nextState.outs).toBe(0);
  });

  it('en DP con 2 outs y corredor en 1ª cae a GO y cierra entrada', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = playCode(g, '1B').nextState; // 1ª
    g = playCode(g, 'SO').nextState; // 1 out
    g = playCode(g, 'SO').nextState; // 2 outs
    const res = playCode(g, 'DP');
    expect(res.playEvent.effectiveCode).toBe('GO');
    expect(res.nextState.half).toBe('bottom');
  });

  it('maneja Fly de Sacrificio (SF) con <2 outs vs 2 outs (cae a FO)', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = playCode(g, '3B').nextState; // corredor en 3ª
    const sfRes = playCode(g, 'SF');
    expect(sfRes.playEvent.effectiveCode).toBe('SF');
    expect(sfRes.nextState.away.runs).toBe(1);
    expect(sfRes.nextState.outs).toBe(1);
    expect(sfRes.nextState.batterStats[away.lineup[1].id].ab).toBe(0);
    expect(sfRes.nextState.batterStats[away.lineup[1].id].sf).toBe(1);
    expect(sfRes.nextState.batterStats[away.lineup[1].id].rbi).toBe(1);

    // Sin corredor en 3ª: SF actúa como FO y sí cuenta AB
    const foRes = playCode(sfRes.nextState, 'SF');
    expect(foRes.playEvent.effectiveCode).toBe('FO');
    expect(foRes.nextState.outs).toBe(2);
    expect(foRes.nextState.batterStats[away.lineup[2].id].ab).toBe(1);

    // Con corredor en 3ª y 2 outs: SF cae a FO sin anotar ni SF
    const withRunnerAtTwoOuts = playCode(foRes.nextState, '3B').nextState;
    const twoOutFo = playCode(withRunnerAtTwoOuts, 'SF');
    expect(twoOutFo.playEvent.effectiveCode).toBe('FO');
    expect(twoOutFo.playEvent.runsScored).toBe(0);
    expect(twoOutFo.nextState.batterStats[away.lineup[4].id].sf).toBe(0);
    expect(twoOutFo.nextState.batterStats[away.lineup[4].id].ab).toBe(1);
  });

  it('resuelve correctamente eventos ERR, HBP, WP y BUNT', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });

    // ERR suma error defensivo, avanza 1 base y cuenta AB sin hit
    g = playCode(g, 'ERR').nextState;
    expect(g.home.errors).toBe(1);
    expect(g.away.hits).toBe(0);
    expect(g.bases.first?.playerId).toBe(away.lineup[0].id);

    // WP avanza corredores sin cambiar batterIndex (mismo bateador sigue en turno)
    const batterBeforeWp = g.away.batterIndex;
    g = playCode(g, 'WP').nextState;
    expect(g.away.batterIndex).toBe(batterBeforeWp);
    expect(g.bases.first).toBeNull();
    expect(g.bases.second?.playerId).toBe(away.lineup[0].id);

    // BUNT con corredor en 2ª avanza a 3ª, suma 1 out y no cuenta AB
    const batterBunt = away.lineup[g.away.batterIndex].id;
    g = playCode(g, 'BUNT').nextState;
    expect(g.outs).toBe(1);
    expect(g.bases.third?.playerId).toBe(away.lineup[0].id);
    expect(g.batterStats[batterBunt].ab).toBe(0);
    expect(g.batterStats[batterBunt].sf).toBe(1);

    // HBP pone corredor en 1ª sin sumar AB ni BB
    const batterHbp = away.lineup[g.away.batterIndex].id;
    g = playCode(g, 'HBP').nextState;
    expect(g.bases.first?.playerId).toBe(batterHbp);
    expect(g.batterStats[batterHbp].ab).toBe(0);
    expect(g.batterStats[batterHbp].bb).toBe(0);
  });

  it('inicia home.inningScores vacío y omite la baja final (X) si el local ya gana tras la alta', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    expect(g.home.inningScores).toEqual([]);

    for (let i = 0; i < 3; i++) g = playCode(g, 'SO').nextState;
    expect(g.half).toBe('bottom');
    expect(g.home.inningScores).toEqual([0]);

    g = playCode(g, 'HR').nextState;
    for (let i = 0; i < 3; i++) g = playCode(g, 'SO').nextState;

    for (let i = 0; i < 9; i++) g = playCode(g, 'SO').nextState;

    expect(g.isFinished).toBe(true);
    expect(g.winnerSide).toBe('home');
    expect(g.inning).toBe(3);
    expect(g.half).toBe('top');
    expect(g.home.inningScores[2]).toBeUndefined();
  });

  it('resuelve Extra Innings cuando persiste empate tras la entrada reglamentaria', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    for (let i = 0; i < 18; i++) {
      g = playCode(g, 'SO').nextState;
    }
    expect(g.isFinished).toBe(false);
    expect(g.inning).toBe(4);
    expect(g.half).toBe('top');

    g = playCode(g, 'HR').nextState;
    for (let i = 0; i < 3; i++) g = playCode(g, 'SO').nextState;
    for (let i = 0; i < 3; i++) g = playCode(g, 'SO').nextState;

    expect(g.isFinished).toBe(true);
    expect(g.winnerSide).toBe('away');
    expect(g.away.runs).toBe(1);
    expect(g.home.runs).toBe(0);

    const sim = simulateFullGame(away, home, 9);
    expect(sim.isFinished).toBe(true);
    expect(sim.away.runs).not.toBe(sim.home.runs);
  });

  it('conserva todo el playLog (>80 jugadas) con IDs únicos monotónicos', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    for (let i = 0; i < 90; i++) {
      if (g.isFinished) break;
      g = playCode(g, i % 3 === 0 ? 'BB' : 'SO').nextState;
    }
    expect(g.playLog.length).toBeGreaterThan(80);
    const ids = new Set(g.playLog.map((p) => p.id));
    expect(ids.size).toBe(g.playLog.length);
  });

  it('permite relevar lanzador sin reingreso y calcula MVP del partido', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    const starterId = g.home.pitcherId;
    const relievers = getAvailableRelievers(g, 'home');
    expect(relievers).toHaveLength(2);

    g = playCode(g, 'SO').nextState;
    g = changePitcher(g, 'home', relievers[0].id);
    expect(g.home.pitcherId).toBe(relievers[0].id);
    expect(g.home.usedPitcherIds).toEqual([starterId, relievers[0].id]);

    expect(() => changePitcher(g, 'home', starterId)).toThrow();
    expect(() => changePitcher(g, 'home', away.pitchers[0].id)).toThrow();

    g = playCode(g, 'SO').nextState;
    expect(g.pitcherStats[starterId].so).toBe(1);
    expect(g.pitcherStats[relievers[0].id].so).toBe(1);

    const sim = simulateFullGame(away, home, 3);
    const mvp = getGameMvp(sim);
    expect(mvp).not.toBeNull();
    const expectedShort = sim.winnerSide === 'away' ? away.shortName : home.shortName;
    expect(mvp?.teamShortName).toBe(expectedShort);
  });

  it('garantiza contraste WCAG AA (>= 4.5:1) para texto sobre colores de los 10 clubes ficticios', () => {
    expect(LEAGUE_TEAMS).toHaveLength(10);
    for (const team of LEAGUE_TEAMS) {
      const fg = getContrastTextColor(team.primaryColor);
      expect(contrastRatio(fg, team.primaryColor)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
