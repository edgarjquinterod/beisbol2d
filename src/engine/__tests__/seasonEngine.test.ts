import { describe, expect, it } from 'vitest';
import { getTeamById } from '../../data/leagueTeams';
import { simulateFullGame } from '../cardEngine';
import { createGame } from '../gameEngine';
import {
  createSeason,
  getNextUserGame,
  recordSeasonGameResult,
  simulateNextRound,
  simulateRemainingPlayoffs,
  sortStandings,
} from '../seasonEngine';

describe('Motor de Temporada Liga del Barrio y Playoffs', () => {
  it('genera calendario round-robin válido de 9 y 18 jornadas con 10 equipos', () => {
    const s9 = createSeason('tac', 9, 5);
    expect(s9.schedule).toHaveLength(45);
    const s18 = createSeason('tac', 18, 5);
    expect(s18.schedule).toHaveLength(90);
  });

  it('acumula estadísticas, avanza jornadas, respeta localías de playoffs y corona campeón', () => {
    let season = createSeason('tac', 9, 3);

    const g1 = getNextUserGame(season)!;
    expect(g1).toBeTruthy();

    // Verificar conservación de seasonGameId en createGame
    const created = createGame(getTeamById(g1.awayTeamId), getTeamById(g1.homeTeamId), {
      totalInnings: 3,
      mode: 'ai',
      seasonGameId: g1.id,
    });
    expect(created.seasonGameId).toBe(g1.id);

    const sim1 = simulateFullGame(
      getTeamById(g1.awayTeamId),
      getTeamById(g1.homeTeamId),
      3,
      undefined,
      g1.id,
    );
    season = recordSeasonGameResult(season, g1.id, sim1);
    expect(season.currentRound).toBe(2);
    expect(season.schedule.filter((g) => g.played)).toHaveLength(5);

    // Protección contra doble registro del mismo gameId
    const afterDuplicate = recordSeasonGameResult(season, g1.id, sim1);
    expect(afterDuplicate).toBe(season);
    const totalWinsAfterDup = Object.values(afterDuplicate.standings).reduce(
      (acc, r) => acc + r.w,
      0,
    );
    expect(totalWinsAfterDup).toBe(5);

    while (season.phase === 'regular') {
      season = simulateNextRound(season);
    }
    expect(season.phase).toBe('semifinals');
    expect(season.semifinals).toHaveLength(2);

    const sorted = sortStandings(season.standings);
    const semiA = season.semifinals[0];
    expect(semiA.higherSeedId).toBe(sorted[0].teamId);
    expect(semiA.lowerSeedId).toBe(sorted[3].teamId);

    // Semifinales 2 de 3: formato 1-1-1 (Juego 1 y Juego 3 en casa del mejor sembrado)
    expect(semiA.games).toHaveLength(3);
    expect(semiA.games[0].homeTeamId).toBe(semiA.higherSeedId);
    expect(semiA.games[1].homeTeamId).toBe(semiA.lowerSeedId);
    expect(semiA.games[2].homeTeamId).toBe(semiA.higherSeedId);

    // Avanzar hasta Serie Final
    season = simulateRemainingPlayoffs(season);
    expect(season.phase).toBe('champion');
    expect(season.championTeamId).toBeTruthy();
    expect(season.finalSeries?.winnerId).toBe(season.championTeamId);

    // Serie Final 3 de 5: formato 2-2-1 (Juegos 1, 2 y 5 en casa del mejor sembrado)
    const fs = season.finalSeries!;
    expect(fs.games).toHaveLength(5);
    expect(fs.games[0].homeTeamId).toBe(fs.higherSeedId);
    expect(fs.games[1].homeTeamId).toBe(fs.higherSeedId);
    expect(fs.games[2].homeTeamId).toBe(fs.lowerSeedId);
    expect(fs.games[3].homeTeamId).toBe(fs.lowerSeedId);
    expect(fs.games[4].homeTeamId).toBe(fs.higherSeedId);
  });
});
