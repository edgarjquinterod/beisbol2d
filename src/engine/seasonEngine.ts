import { getTeamById, LEAGUE_TEAMS } from '../data/leagueTeams';
import type {
  BatterStats,
  GameplayStyle,
  GameState,
  PitcherStats,
  PlayoffSeries,
  ScheduledGame,
  SeasonState,
  StandingRow,
} from '../types/baseball';
import { simulateFullGame } from './cardEngine';

function generateRoundRobinSchedule(
  teamIds: string[],
  scheduleLength: 9 | 18,
  userTeamId: string,
): ScheduledGame[] {
  const n = teamIds.length; // 10
  const fixed = teamIds[0];
  const rotating = teamIds.slice(1);
  const firstHalfRounds: ScheduledGame[] = [];

  for (let round = 1; round <= n - 1; round++) {
    const arrangement = [fixed, ...rotating];
    for (let i = 0; i < n / 2; i++) {
      const t1 = arrangement[i];
      const t2 = arrangement[n - 1 - i];
      const flipHome = (round + i) % 2 === 0;
      const awayTeamId = flipHome ? t2 : t1;
      const homeTeamId = flipHome ? t1 : t2;
      firstHalfRounds.push({
        id: `reg-r${round}-g${i + 1}`,
        round,
        awayTeamId,
        homeTeamId,
        played: false,
        isUserGame: awayTeamId === userTeamId || homeTeamId === userTeamId,
      });
    }
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  if (scheduleLength === 9) {
    return firstHalfRounds;
  }

  const secondHalfRounds: ScheduledGame[] = firstHalfRounds.map((g, idx) => ({
    id: `reg-r${g.round + (n - 1)}-g${(idx % (n / 2)) + 1}`,
    round: g.round + (n - 1),
    awayTeamId: g.homeTeamId,
    homeTeamId: g.awayTeamId,
    played: false,
    isUserGame: g.isUserGame,
  }));

  return [...firstHalfRounds, ...secondHalfRounds];
}

function initStandings(): Record<string, StandingRow> {
  const map: Record<string, StandingRow> = {};
  for (const team of LEAGUE_TEAMS) {
    map[team.id] = {
      teamId: team.id,
      w: 0,
      l: 0,
      rs: 0,
      ra: 0,
      streak: 0,
    };
  }
  return map;
}

function initSeasonBatterStats(): Record<string, BatterStats> {
  const map: Record<string, BatterStats> = {};
  for (const team of LEAGUE_TEAMS) {
    for (const batter of team.lineup) {
      map[batter.id] = {
        playerId: batter.id,
        teamId: team.id,
        g: 0,
        ab: 0,
        r: 0,
        h: 0,
        doubles: 0,
        triples: 0,
        hr: 0,
        rbi: 0,
        bb: 0,
        so: 0,
        sf: 0,
      };
    }
  }
  return map;
}

function initSeasonPitcherStats(): Record<string, PitcherStats> {
  const map: Record<string, PitcherStats> = {};
  for (const team of LEAGUE_TEAMS) {
    for (const pitcher of team.pitchers) {
      map[pitcher.id] = {
        playerId: pitcher.id,
        teamId: team.id,
        g: 0,
        w: 0,
        l: 0,
        outsRecorded: 0,
        h: 0,
        r: 0,
        bb: 0,
        so: 0,
        hr: 0,
      };
    }
  }
  return map;
}

export function createSeason(
  userTeamId: string,
  scheduleLength: 9 | 18,
  totalInnings: 3 | 5 | 9,
  gameplayStyle: GameplayStyle = 'cards',
): SeasonState {
  const teamIds = LEAGUE_TEAMS.map((t) => t.id);
  return {
    id: `season-${Date.now()}`,
    createdAt: new Date().toISOString(),
    userTeamId,
    scheduleLength,
    totalInnings,
    gameplayStyle,
    currentRound: 1,
    phase: 'regular',
    standings: initStandings(),
    schedule: generateRoundRobinSchedule(teamIds, scheduleLength, userTeamId),
    semifinals: [],
    finalSeries: null,
    championTeamId: null,
    batterStats: initSeasonBatterStats(),
    pitcherStats: initSeasonPitcherStats(),
  };
}

export function sortStandings(standings: Record<string, StandingRow>): StandingRow[] {
  return Object.values(standings).sort((a, b) => {
    const pctA = a.w + a.l > 0 ? a.w / (a.w + a.l) : 0;
    const pctB = b.w + b.l > 0 ? b.w / (b.w + b.l) : 0;
    if (pctB !== pctA) return pctB - pctA;
    const diffA = a.rs - a.ra;
    const diffB = b.rs - b.ra;
    if (diffB !== diffA) return diffB - diffA;
    if (b.rs !== a.rs) return b.rs - a.rs;
    return b.w - a.w;
  });
}

function accumulateGameStats(
  seasonBatters: Record<string, BatterStats>,
  seasonPitchers: Record<string, PitcherStats>,
  finishedGame: GameState,
): {
  batterStats: Record<string, BatterStats>;
  pitcherStats: Record<string, PitcherStats>;
} {
  const nextBatters: Record<string, BatterStats> = {};
  for (const [id, st] of Object.entries(seasonBatters)) {
    nextBatters[id] = { ...st };
  }
  const nextPitchers: Record<string, PitcherStats> = {};
  for (const [id, st] of Object.entries(seasonPitchers)) {
    nextPitchers[id] = { ...st };
  }

  for (const [id, gs] of Object.entries(finishedGame.batterStats)) {
    const target = nextBatters[id];
    if (!target) continue;
    target.g += gs.g;
    target.ab += gs.ab;
    target.r += gs.r;
    target.h += gs.h;
    target.doubles += gs.doubles;
    target.triples += gs.triples;
    target.hr += gs.hr;
    target.rbi += gs.rbi;
    target.bb += gs.bb;
    target.so += gs.so;
    target.sf += gs.sf;
  }

  for (const [id, ps] of Object.entries(finishedGame.pitcherStats)) {
    const target = nextPitchers[id];
    if (!target) continue;
    target.g += ps.g;
    target.w += ps.w;
    target.l += ps.l;
    target.outsRecorded += ps.outsRecorded;
    target.h += ps.h;
    target.r += ps.r;
    target.bb += ps.bb;
    target.so += ps.so;
    target.hr += ps.hr;
  }

  return { batterStats: nextBatters, pitcherStats: nextPitchers };
}

function applyGameToStandings(
  standings: Record<string, StandingRow>,
  awayTeamId: string,
  homeTeamId: string,
  awayRuns: number,
  homeRuns: number,
): Record<string, StandingRow> {
  const next: Record<string, StandingRow> = {};
  for (const [id, row] of Object.entries(standings)) {
    next[id] = { ...row };
  }
  const awayRow = next[awayTeamId];
  const homeRow = next[homeTeamId];
  awayRow.rs += awayRuns;
  awayRow.ra += homeRuns;
  homeRow.rs += homeRuns;
  homeRow.ra += awayRuns;

  if (awayRuns > homeRuns) {
    awayRow.w += 1;
    homeRow.l += 1;
    awayRow.streak = awayRow.streak >= 0 ? awayRow.streak + 1 : 1;
    homeRow.streak = homeRow.streak <= 0 ? homeRow.streak - 1 : -1;
  } else {
    homeRow.w += 1;
    awayRow.l += 1;
    homeRow.streak = homeRow.streak >= 0 ? homeRow.streak + 1 : 1;
    awayRow.streak = awayRow.streak <= 0 ? awayRow.streak - 1 : -1;
  }
  return next;
}

function buildPlayoffSeries(
  id: string,
  stage: 'semifinal' | 'final',
  label: string,
  higherSeedId: string,
  lowerSeedId: string,
  winsNeeded: number,
  userTeamId: string,
): PlayoffSeries {
  const maxGames = winsNeeded * 2 - 1;
  const games: ScheduledGame[] = [];
  for (let i = 1; i <= maxGames; i++) {
    // Semifinales (al mejor de 3): formato 1-1-1 (juegos 1 y 3 en casa del mejor sembrado)
    // Serie Final (al mejor de 5): formato 2-2-1 (juegos 1, 2 y 5 en casa del mejor sembrado)
    const higherIsHome = maxGames === 3 ? i === 1 || i === 3 : i === 1 || i === 2 || i === 5;
    const awayTeamId = higherIsHome ? lowerSeedId : higherSeedId;
    const homeTeamId = higherIsHome ? higherSeedId : lowerSeedId;
    games.push({
      id: `${id}-g${i}`,
      round: i,
      awayTeamId,
      homeTeamId,
      played: false,
      isUserGame: awayTeamId === userTeamId || homeTeamId === userTeamId,
    });
  }

  return {
    id,
    stage,
    label,
    higherSeedId,
    lowerSeedId,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    winsNeeded,
    games,
    winnerId: null,
  };
}

export function getNextUserGame(season: SeasonState): ScheduledGame | null {
  if (season.phase === 'regular') {
    return (
      season.schedule.find(
        (g) => g.round === season.currentRound && g.isUserGame && !g.played,
      ) ?? null
    );
  }
  if (season.phase === 'semifinals') {
    for (const series of season.semifinals) {
      if (series.winnerId) continue;
      if (
        series.higherSeedId === season.userTeamId ||
        series.lowerSeedId === season.userTeamId
      ) {
        return series.games.find((g) => !g.played) ?? null;
      }
    }
    return null;
  }
  if (season.phase === 'final' && season.finalSeries && !season.finalSeries.winnerId) {
    if (
      season.finalSeries.higherSeedId === season.userTeamId ||
      season.finalSeries.lowerSeedId === season.userTeamId
    ) {
      return season.finalSeries.games.find((g) => !g.played) ?? null;
    }
  }
  return null;
}

export function getPitcherRotationIndex(round: number): number {
  return (round - 1) % 3;
}

export function recordSeasonGameResult(
  season: SeasonState,
  gameId: string,
  finishedGame: GameState,
): SeasonState {
  if (!finishedGame.isFinished || !finishedGame.winnerSide) {
    throw new Error('Solo se pueden registrar partidos finalizados.');
  }

  // Evitar doble registro si el partido ya fue asentado previamente
  if (season.phase === 'regular') {
    const existing = season.schedule.find((g) => g.id === gameId);
    if (!existing || existing.played) return season;
  } else if (season.phase === 'semifinals') {
    const existing = season.semifinals.flatMap((s) => s.games).find((g) => g.id === gameId);
    if (!existing || existing.played) return season;
  } else if (season.phase === 'final' && season.finalSeries) {
    const existing = season.finalSeries.games.find((g) => g.id === gameId);
    if (!existing || existing.played) return season;
  } else {
    return season;
  }

  const winnerTeamId =
    finishedGame.winnerSide === 'away' ? finishedGame.away.teamId : finishedGame.home.teamId;

  let { batterStats, pitcherStats } = accumulateGameStats(
    season.batterStats,
    season.pitcherStats,
    finishedGame,
  );

  if (season.phase === 'regular') {
    let standings = { ...season.standings };
    const schedule = season.schedule.map((g) => {
      if (g.id !== gameId) return g;
      return {
        ...g,
        awayRuns: finishedGame.away.runs,
        homeRuns: finishedGame.home.runs,
        awayHits: finishedGame.away.hits,
        homeHits: finishedGame.home.hits,
        winnerTeamId,
        played: true,
      };
    });

    const targetGame = schedule.find((g) => g.id === gameId);
    if (targetGame) {
      standings = applyGameToStandings(
        standings,
        targetGame.awayTeamId,
        targetGame.homeTeamId,
        finishedGame.away.runs,
        finishedGame.home.runs,
      );
    }

    // Simular los demás partidos de la misma jornada automáticamente
    const roundToSimulate = targetGame?.round ?? season.currentRound;
    const pitcherIdx = getPitcherRotationIndex(roundToSimulate);

    const updatedSchedule = schedule.map((g) => {
      if (g.round !== roundToSimulate || g.played) return g;
      const simGame = simulateFullGame(
        getTeamById(g.awayTeamId),
        getTeamById(g.homeTeamId),
        season.totalInnings,
        { away: pitcherIdx, home: pitcherIdx },
        g.id,
      );
      const acc = accumulateGameStats(batterStats, pitcherStats, simGame);
      batterStats = acc.batterStats;
      pitcherStats = acc.pitcherStats;
      standings = applyGameToStandings(
        standings,
        g.awayTeamId,
        g.homeTeamId,
        simGame.away.runs,
        simGame.home.runs,
      );
      const simWinner =
        simGame.winnerSide === 'away' ? g.awayTeamId : g.homeTeamId;
      return {
        ...g,
        awayRuns: simGame.away.runs,
        homeRuns: simGame.home.runs,
        awayHits: simGame.away.hits,
        homeHits: simGame.home.hits,
        winnerTeamId: simWinner,
        played: true,
      };
    });

    const allPlayed = updatedSchedule.every((g) => g.played);
    if (allPlayed) {
      const sorted = sortStandings(standings);
      const seed1 = sorted[0].teamId;
      const seed2 = sorted[1].teamId;
      const seed3 = sorted[2].teamId;
      const seed4 = sorted[3].teamId;

      const semifinals: PlayoffSeries[] = [
        buildPlayoffSeries('semi-1', 'semifinal', 'Semifinal A (#1 vs #4)', seed1, seed4, 2, season.userTeamId),
        buildPlayoffSeries('semi-2', 'semifinal', 'Semifinal B (#2 vs #3)', seed2, seed3, 2, season.userTeamId),
      ];

      return {
        ...season,
        phase: 'semifinals',
        standings,
        schedule: updatedSchedule,
        semifinals,
        batterStats,
        pitcherStats,
      };
    }

    return {
      ...season,
      currentRound: Math.min(roundToSimulate + 1, season.scheduleLength),
      standings,
      schedule: updatedSchedule,
      batterStats,
      pitcherStats,
    };
  }

  if (season.phase === 'semifinals') {
    let playedRoundIdx = 0;
    let semifinals = season.semifinals.map((series) => {
      const gameIdx = series.games.findIndex((g) => g.id === gameId);
      if (gameIdx === -1) return series;
      playedRoundIdx = gameIdx;
      const updatedGames = series.games.map((g) =>
        g.id === gameId
          ? {
              ...g,
              awayRuns: finishedGame.away.runs,
              homeRuns: finishedGame.home.runs,
              awayHits: finishedGame.away.hits,
              homeHits: finishedGame.home.hits,
              winnerTeamId,
              played: true,
            }
          : g,
      );
      const higherSeedWins =
        series.higherSeedWins + (winnerTeamId === series.higherSeedId ? 1 : 0);
      const lowerSeedWins =
        series.lowerSeedWins + (winnerTeamId === series.lowerSeedId ? 1 : 0);
      const winnerId =
        higherSeedWins >= series.winsNeeded
          ? series.higherSeedId
          : lowerSeedWins >= series.winsNeeded
            ? series.lowerSeedId
            : null;
      return {
        ...series,
        games: updatedGames,
        higherSeedWins,
        lowerSeedWins,
        winnerId,
      };
    });

    // Avanzar la otra serie de semifinal al mismo ritmo
    semifinals = semifinals.map((series) => {
      if (series.winnerId) return series;
      const targetSlot = series.games[playedRoundIdx];
      if (!targetSlot || targetSlot.played || targetSlot.id === gameId) return series;

      const pitcherIdx = getPitcherRotationIndex(targetSlot.round);
      const sim = simulateFullGame(
        getTeamById(targetSlot.awayTeamId),
        getTeamById(targetSlot.homeTeamId),
        season.totalInnings,
        { away: pitcherIdx, home: pitcherIdx },
        targetSlot.id,
      );
      const acc = accumulateGameStats(batterStats, pitcherStats, sim);
      batterStats = acc.batterStats;
      pitcherStats = acc.pitcherStats;
      const simWinner = sim.winnerSide === 'away' ? targetSlot.awayTeamId : targetSlot.homeTeamId;
      const updatedGames = series.games.map((g) =>
        g.id === targetSlot.id
          ? {
              ...g,
              awayRuns: sim.away.runs,
              homeRuns: sim.home.runs,
              awayHits: sim.away.hits,
              homeHits: sim.home.hits,
              winnerTeamId: simWinner,
              played: true,
            }
          : g,
      );
      const higherSeedWins =
        series.higherSeedWins + (simWinner === series.higherSeedId ? 1 : 0);
      const lowerSeedWins =
        series.lowerSeedWins + (simWinner === series.lowerSeedId ? 1 : 0);
      const winnerId =
        higherSeedWins >= series.winsNeeded
          ? series.higherSeedId
          : lowerSeedWins >= series.winsNeeded
            ? series.lowerSeedId
            : null;
      return {
        ...series,
        games: updatedGames,
        higherSeedWins,
        lowerSeedWins,
        winnerId,
      };
    });

    if (semifinals.every((s) => s.winnerId !== null)) {
      const sorted = sortStandings(season.standings);
      const rankOf = (teamId: string) => sorted.findIndex((r) => r.teamId === teamId);
      const w1 = semifinals[0].winnerId!;
      const w2 = semifinals[1].winnerId!;
      const [higher, lower] = rankOf(w1) <= rankOf(w2) ? [w1, w2] : [w2, w1];
      const finalSeries = buildPlayoffSeries(
        'final-barrio',
        'final',
        'Serie Final Liga del Barrio',
        higher,
        lower,
        3,
        season.userTeamId,
      );
      return {
        ...season,
        phase: 'final',
        semifinals,
        finalSeries,
        batterStats,
        pitcherStats,
      };
    }

    return {
      ...season,
      semifinals,
      batterStats,
      pitcherStats,
    };
  }

  if (season.phase === 'final' && season.finalSeries) {
    const series = season.finalSeries;
    const updatedGames = series.games.map((g) =>
      g.id === gameId
        ? {
            ...g,
            awayRuns: finishedGame.away.runs,
            homeRuns: finishedGame.home.runs,
            awayHits: finishedGame.away.hits,
            homeHits: finishedGame.home.hits,
            winnerTeamId,
            played: true,
          }
        : g,
    );
    const higherSeedWins =
      series.higherSeedWins + (winnerTeamId === series.higherSeedId ? 1 : 0);
    const lowerSeedWins =
      series.lowerSeedWins + (winnerTeamId === series.lowerSeedId ? 1 : 0);
    const winnerId =
      higherSeedWins >= series.winsNeeded
        ? series.higherSeedId
        : lowerSeedWins >= series.winsNeeded
          ? series.lowerSeedId
          : null;

    const updatedFinal: PlayoffSeries = {
      ...series,
      games: updatedGames,
      higherSeedWins,
      lowerSeedWins,
      winnerId,
    };

    return {
      ...season,
      phase: winnerId ? 'champion' : 'final',
      finalSeries: updatedFinal,
      championTeamId: winnerId,
      batterStats,
      pitcherStats,
    };
  }

  return season;
}

export function simulateRemainingPlayoffs(season: SeasonState): SeasonState {
  let current = season;
  let guard = 0;

  while (current.phase !== 'champion' && guard < 30) {
    guard += 1;
    if (current.phase === 'semifinals') {
      const pendingSeries = current.semifinals.find((s) => !s.winnerId);
      if (!pendingSeries) break;
      const nextGame = pendingSeries.games.find((g) => !g.played);
      if (!nextGame) break;
      const pitcherIdx = getPitcherRotationIndex(nextGame.round);
      const sim = simulateFullGame(
        getTeamById(nextGame.awayTeamId),
        getTeamById(nextGame.homeTeamId),
        current.totalInnings,
        { away: pitcherIdx, home: pitcherIdx },
        nextGame.id,
      );
      current = recordSeasonGameResult(current, nextGame.id, sim);
    } else if (current.phase === 'final' && current.finalSeries && !current.finalSeries.winnerId) {
      const nextGame = current.finalSeries.games.find((g) => !g.played);
      if (!nextGame) break;
      const pitcherIdx = getPitcherRotationIndex(nextGame.round);
      const sim = simulateFullGame(
        getTeamById(nextGame.awayTeamId),
        getTeamById(nextGame.homeTeamId),
        current.totalInnings,
        { away: pitcherIdx, home: pitcherIdx },
        nextGame.id,
      );
      current = recordSeasonGameResult(current, nextGame.id, sim);
    } else {
      break;
    }
  }

  return current;
}

export function simulateNextRound(season: SeasonState): SeasonState {
  if (season.phase !== 'regular') return season;
  const userGame = getNextUserGame(season);
  if (!userGame) return season;
  const pitcherIdx = getPitcherRotationIndex(userGame.round);
  const sim = simulateFullGame(
    getTeamById(userGame.awayTeamId),
    getTeamById(userGame.homeTeamId),
    season.totalInnings,
    { away: pitcherIdx, home: pitcherIdx },
    userGame.id,
  );
  return recordSeasonGameResult(season, userGame.id, sim);
}
