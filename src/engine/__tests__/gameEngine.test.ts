import { describe, expect, it } from 'vitest';
import { DICE_TABLE, lookupDiceOutcome } from '../../data/diceTable';
import { getTeamById, LMP_TEAMS } from '../../data/lmpTeams';
import { contrastRatio, getContrastTextColor } from '../../utils/colors';
import {
  applyDiceRoll,
  changePitcher,
  createGame,
  getAvailableRelievers,
  getGameMvp,
  simulateFullGame,
} from '../gameEngine';

describe('Tabla de 21 combinaciones 2d6', () => {
  it('cubre exactamente 21 combinaciones únicas y todas las 36 parejas de dados 1..6', () => {
    expect(DICE_TABLE).toHaveLength(21);
    const seen = new Set<string>();
    for (let d1 = 1; d1 <= 6; d1++) {
      for (let d2 = 1; d2 <= 6; d2++) {
        const forward = lookupDiceOutcome(d1, d2);
        const reverse = lookupDiceOutcome(d2, d1);
        expect(forward.key).toBe(reverse.key);
        expect(forward.code).toBe(reverse.code);
        seen.add(forward.key);
      }
    }
    expect(seen.size).toBe(21);
    expect(lookupDiceOutcome(1, 1).code).toBe('HR');
    expect(lookupDiceOutcome(6, 6).code).toBe('HR');
    expect(lookupDiceOutcome(2, 2).code).toBe('DP');
    expect(lookupDiceOutcome(5, 6).code).toBe('SF');
    expect(lookupDiceOutcome(3, 4).code).toBe('3B');
  });
});

describe('Motor de reglas de béisbol', () => {
  const away = getTeamById('cul');
  const home = getTeamById('hmo');

  it('avanza corredores correctamente en 1B, 2B, 3B, HR y BB (solo forzados)', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });

    // 1-6: Sencillo -> corredor en 1ª
    g = applyDiceRoll(g, 1, 6).nextState;
    expect(g.bases.first?.playerId).toBe(away.lineup[0].id);
    expect(g.bases.second).toBeNull();

    // 1-4: Base por bolas -> corredor forzado a 2ª
    g = applyDiceRoll(g, 1, 4).nextState;
    expect(g.bases.first?.playerId).toBe(away.lineup[1].id);
    expect(g.bases.second?.playerId).toBe(away.lineup[0].id);

    // 1-2: Doble -> corredor en 1ª avanza a 3ª y corredor en 2ª anota
    g = applyDiceRoll(g, 1, 2).nextState;
    expect(g.away.runs).toBe(1);
    expect(g.bases.first).toBeNull();
    expect(g.bases.second?.playerId).toBe(away.lineup[2].id);
    expect(g.bases.third?.playerId).toBe(away.lineup[1].id);

    // 3-3: BB con corredor en 2ª y 3ª (1ª vacía) -> NO fuerza avance de 2ª ni 3ª
    g = applyDiceRoll(g, 3, 3).nextState;
    expect(g.away.runs).toBe(1);
    expect(g.bases.first?.playerId).toBe(away.lineup[3].id);
    expect(g.bases.second?.playerId).toBe(away.lineup[2].id);
    expect(g.bases.third?.playerId).toBe(away.lineup[1].id);

    // 4-4: BB con bases llenas -> anota 1 carrera forzada
    g = applyDiceRoll(g, 4, 4).nextState;
    expect(g.away.runs).toBe(2);

    // 1-1: Home Run con bases llenas (Grand Slam) -> anotan 4
    g = applyDiceRoll(g, 1, 1).nextState;
    expect(g.away.runs).toBe(6);
    expect(g.bases.first).toBeNull();
    expect(g.bases.second).toBeNull();
    expect(g.bases.third).toBeNull();
  });

  it('maneja Doble Play (2-2) con corredor en 1ª vs sin corredor en 1ª', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    const dpAsGo = applyDiceRoll(g, 2, 2);
    expect(dpAsGo.playEvent.effectiveCode).toBe('GO');
    expect(dpAsGo.nextState.outs).toBe(1);

    g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = applyDiceRoll(g, 1, 6).nextState;
    const realDp = applyDiceRoll(g, 2, 2);
    expect(realDp.playEvent.effectiveCode).toBe('DP');
    expect(realDp.nextState.outs).toBe(2);
    expect(realDp.nextState.bases.first).toBeNull();
  });

  it('en DP (2-2) con 0 outs anota 3ª sin RBI, avanza 2ª a 3ª y detecta Walk-Off si rompe empate', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    for (let i = 0; i < 15; i++) {
      g = applyDiceRoll(g, 2, 4).nextState; // Llega a baja 3ª 0-0 con 0 outs
    }
    // Llenar bases en baja 3ª con 0 outs: 1B, 1B, 1B
    g = applyDiceRoll(g, 1, 6).nextState;
    g = applyDiceRoll(g, 1, 6).nextState;
    g = applyDiceRoll(g, 1, 6).nextState;
    expect(g.bases.third).not.toBeNull();
    expect(g.bases.second).not.toBeNull();
    expect(g.bases.first).not.toBeNull();

    const dpWalkOff = applyDiceRoll(g, 2, 2);
    expect(dpWalkOff.playEvent.effectiveCode).toBe('DP');
    expect(dpWalkOff.playEvent.runsScored).toBe(1);
    expect(dpWalkOff.playEvent.rbi).toBe(0);
    expect(dpWalkOff.nextState.isFinished).toBe(true);
    expect(dpWalkOff.nextState.isWalkOff).toBe(true);
    expect(dpWalkOff.playEvent.description).toContain('WALK-OFF');
  });

  it('en DP (2-2) con 1 out y corredor en 3ª cierra la entrada sin anotar carrera', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = applyDiceRoll(g, 3, 4).nextState; // Triple -> corredor en 3ª
    g = applyDiceRoll(g, 1, 6).nextState; // Sencillo -> anota 3ª (1-0) y queda en 1ª
    g = applyDiceRoll(g, 3, 4).nextState; // Triple -> anota 1ª (2-0) y queda en 3ª
    g = applyDiceRoll(g, 1, 6).nextState; // Sencillo... espera: 1B anota 3ª; mejor BB para no anotar
    expect(g.away.runs).toBe(3);

    // Reiniciamos preciso: 3B (3ª ocupada), BB (1ª y 3ª), SO (1 out), DP (2-2)
    g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = applyDiceRoll(g, 3, 4).nextState; // 3ª
    g = applyDiceRoll(g, 1, 4).nextState; // 1ª y 3ª
    g = applyDiceRoll(g, 2, 4).nextState; // 1 out
    const dpClose = applyDiceRoll(g, 2, 2);
    expect(dpClose.playEvent.effectiveCode).toBe('DP');
    expect(dpClose.playEvent.runsScored).toBe(0);
    expect(dpClose.nextState.away.runs).toBe(0);
    expect(dpClose.nextState.half).toBe('bottom');
    expect(dpClose.nextState.outs).toBe(0);
  });

  it('en DP (2-2) con 2 outs y corredor en 1ª cae a GO y cierra entrada', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = applyDiceRoll(g, 1, 6).nextState; // 1ª
    g = applyDiceRoll(g, 2, 4).nextState; // 1 out
    g = applyDiceRoll(g, 2, 4).nextState; // 2 outs
    const res = applyDiceRoll(g, 2, 2);
    expect(res.playEvent.effectiveCode).toBe('GO');
    expect(res.nextState.half).toBe('bottom');
  });

  it('maneja Fly de Sacrificio (5-6) con <2 outs vs 2 outs (cae a FO)', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat' });
    g = applyDiceRoll(g, 3, 4).nextState; // corredor en 3ª
    const sfRes = applyDiceRoll(g, 5, 6);
    expect(sfRes.playEvent.effectiveCode).toBe('SF');
    expect(sfRes.nextState.away.runs).toBe(1);
    expect(sfRes.nextState.outs).toBe(1);
    expect(sfRes.nextState.batterStats[away.lineup[1].id].ab).toBe(0);
    expect(sfRes.nextState.batterStats[away.lineup[1].id].sf).toBe(1);
    expect(sfRes.nextState.batterStats[away.lineup[1].id].rbi).toBe(1);

    // Sin corredor en 3ª: 5-6 actúa como FO y sí cuenta AB
    const foRes = applyDiceRoll(sfRes.nextState, 5, 6);
    expect(foRes.playEvent.effectiveCode).toBe('FO');
    expect(foRes.nextState.outs).toBe(2);
    expect(foRes.nextState.batterStats[away.lineup[2].id].ab).toBe(1);

    // Con corredor en 3ª y 2 outs: 5-6 cae a FO sin anotar ni SF
    const withRunnerAtTwoOuts = applyDiceRoll(foRes.nextState, 3, 4).nextState;
    const twoOutFo = applyDiceRoll(withRunnerAtTwoOuts, 5, 6);
    expect(twoOutFo.playEvent.effectiveCode).toBe('FO');
    expect(twoOutFo.playEvent.runsScored).toBe(0);
    expect(twoOutFo.nextState.batterStats[away.lineup[4].id].sf).toBe(0);
    expect(twoOutFo.nextState.batterStats[away.lineup[4].id].ab).toBe(1);
  });

  it('rechaza valores de dado inválidos sin mutar el estado', () => {
    const g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    expect(() => applyDiceRoll(g, 0, 3)).toThrow();
    expect(() => applyDiceRoll(g, 4, 7)).toThrow();
    expect(() => applyDiceRoll(g, 1.5, 2)).toThrow();
    expect(() => applyDiceRoll(g, Number.NaN, 2)).toThrow();
    expect(g.playLog).toHaveLength(0);
  });

  it('inicia home.inningScores vacío y omite la baja final (X) si el local ya gana tras la alta', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    expect(g.home.inningScores).toEqual([]);

    // Alta 1ª: 3 outs
    for (let i = 0; i < 3; i++) g = applyDiceRoll(g, 2, 4).nextState;
    expect(g.half).toBe('bottom');
    expect(g.home.inningScores).toEqual([0]);

    // Baja 1ª: local anota HR (1-0) y luego 3 outs
    g = applyDiceRoll(g, 1, 1).nextState;
    for (let i = 0; i < 3; i++) g = applyDiceRoll(g, 2, 4).nextState;

    // 2ª entrada completa sin carreras (6 outs) + alta 3ª sin carreras (3 outs)
    for (let i = 0; i < 9; i++) g = applyDiceRoll(g, 2, 4).nextState;

    expect(g.isFinished).toBe(true);
    expect(g.winnerSide).toBe('home');
    expect(g.inning).toBe(3);
    expect(g.half).toBe('top');
    expect(g.home.inningScores[2]).toBeUndefined();
  });

  it('resuelve Extra Innings cuando persiste empate tras la entrada reglamentaria', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat' });
    // 3 entradas completas 0-0 (18 outs)
    for (let i = 0; i < 18; i++) {
      g = applyDiceRoll(g, 2, 4).nextState;
    }
    expect(g.isFinished).toBe(false);
    expect(g.inning).toBe(4);
    expect(g.half).toBe('top');

    // Alta 4ª: visita anota HR y luego 3 outs
    g = applyDiceRoll(g, 1, 1).nextState;
    for (let i = 0; i < 3; i++) g = applyDiceRoll(g, 2, 4).nextState;
    // Baja 4ª: local se va en blanco (3 outs)
    for (let i = 0; i < 3; i++) g = applyDiceRoll(g, 2, 4).nextState;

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
    // Simular 90 turnos de BB y outs alternados sin terminar el juego
    for (let i = 0; i < 90; i++) {
      if (g.isFinished) break;
      const isWalk = i % 3 === 0;
      g = applyDiceRoll(g, isWalk ? 1 : 2, isWalk ? 4 : 4).nextState;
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

    g = applyDiceRoll(g, 2, 4).nextState; // 1 SO del abridor local
    g = changePitcher(g, 'home', relievers[0].id);
    expect(g.home.pitcherId).toBe(relievers[0].id);
    expect(g.home.usedPitcherIds).toEqual([starterId, relievers[0].id]);

    // No puede reingresar el abridor retirado ni entrar pitcher de otro equipo
    expect(() => changePitcher(g, 'home', starterId)).toThrow();
    expect(() => changePitcher(g, 'home', away.pitchers[0].id)).toThrow();

    g = applyDiceRoll(g, 2, 4).nextState; // 1 SO del relevista
    expect(g.pitcherStats[starterId].so).toBe(1);
    expect(g.pitcherStats[relievers[0].id].so).toBe(1);

    const sim = simulateFullGame(away, home, 3);
    const mvp = getGameMvp(sim);
    expect(mvp).not.toBeNull();
    const expectedShort = sim.winnerSide === 'away' ? away.shortName : home.shortName;
    expect(mvp?.teamShortName).toBe(expectedShort);
  });

  it('garantiza contraste WCAG AA (>= 4.5:1) para texto sobre colores de los 10 equipos LMP', () => {
    for (const team of LMP_TEAMS) {
      const fg = getContrastTextColor(team.primaryColor);
      expect(contrastRatio(fg, team.primaryColor)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
