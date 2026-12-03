import { createInitialCardState } from '../data/cardDeck';
import { getTeamById } from '../data/leagueTeams';
import type {
  BallLanding,
  BasesState,
  Batter,
  BatterStats,
  GameMode,
  GameplayStyle,
  GameState,
  OutcomeCategory,
  OutcomeCode,
  Pitcher,
  PitcherStats,
  PitchFeedback,
  PlayLogEntry,
  PlayOutcomeSummary,
  RunnerOnBase,
  Team,
} from '../types/baseball';

export interface CreateGameConfig {
  totalInnings: 3 | 5 | 9;
  mode: GameMode;
  gameplayStyle?: GameplayStyle;
  userSide?: 'away' | 'home';
  pitcherIndices?: { away: number; home: number };
  gameId?: string;
  seasonGameId?: string | null;
}

export interface GameMvpSummary {
  playerName: string;
  teamShortName: string;
  role: 'Bateador' | 'Lanzador';
  summary: string;
}

const EFFECTIVE_OUTCOME_LABELS: Record<OutcomeCode, string> = {
  HR: 'HOME RUN',
  '3B': 'TRIPLE',
  '2B': 'DOBLE',
  '1B': 'SENCILLO',
  BB: 'BASE POR BOLAS',
  SO: 'STRIKE OUT',
  GO: 'GROUND OUT',
  FO: 'FLY OUT',
  PO: 'POP OUT',
  DP: 'DOBLE PLAY',
  SF: 'FLY DE SACRIFICIO',
  ERR: 'ERROR DEFENSIVO',
  HBP: 'PELOTAZO',
  WP: 'WILD PITCH',
  BUNT: 'TOQUE DE SACRIFICIO',
};

const OUTCOME_CATEGORIES: Record<OutcomeCode, OutcomeCategory> = {
  HR: 'hr',
  '3B': 'hit',
  '2B': 'hit',
  '1B': 'hit',
  BB: 'walk',
  SO: 'out',
  GO: 'out',
  FO: 'out',
  PO: 'out',
  DP: 'out',
  SF: 'out',
  ERR: 'event',
  HBP: 'event',
  WP: 'event',
  BUNT: 'out',
};

export function makeSyntheticOutcome(
  code: OutcomeCode,
  overrideCategory?: OutcomeCategory,
): PlayOutcomeSummary {
  return {
    key: `play-${code}`,
    code,
    label: EFFECTIVE_OUTCOME_LABELS[code],
    shortLabel: code,
    category: overrideCategory ?? OUTCOME_CATEGORIES[code],
  };
}

export function getEffectiveOutcomeLabel(code: OutcomeCode): string {
  return EFFECTIVE_OUTCOME_LABELS[code];
}

export function emptyBases(): BasesState {
  return { first: null, second: null, third: null };
}

function initBatterStatsMap(team: Team): Record<string, BatterStats> {
  const map: Record<string, BatterStats> = {};
  for (const batter of team.lineup) {
    map[batter.id] = {
      playerId: batter.id,
      teamId: team.id,
      g: 1,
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
  return map;
}

function createEmptyPitcherStat(pitcherId: string, teamId: string): PitcherStats {
  return {
    playerId: pitcherId,
    teamId,
    g: 1,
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

function initPitcherStatsMap(team: Team, pitcherIndex: number): Record<string, PitcherStats> {
  const pitcher = team.pitchers[pitcherIndex % team.pitchers.length];
  return {
    [pitcher.id]: createEmptyPitcherStat(pitcher.id, team.id),
  };
}

export function createGame(
  awayTeam: Team,
  homeTeam: Team,
  config: CreateGameConfig,
): GameState {
  const awayPitcherIdx = config.pitcherIndices?.away ?? 0;
  const homePitcherIdx = config.pitcherIndices?.home ?? 0;
  const awayPitcher = awayTeam.pitchers[awayPitcherIdx % awayTeam.pitchers.length];
  const homePitcher = homeTeam.pitchers[homePitcherIdx % homeTeam.pitchers.length];

  const style: GameplayStyle = config.gameplayStyle ?? 'cards';

  return {
    id: config.gameId ?? `game-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    seasonGameId: config.seasonGameId ?? null,
    playSeq: 0,
    mode: config.mode,
    gameplayStyle: style,
    userSide: config.userSide ?? 'away',
    totalInnings: config.totalInnings,
    inning: 1,
    half: 'top',
    outs: 0,
    balls: 0,
    strikes: 0,
    pitchCount: { away: 0, home: 0 },
    pitcherStamina: { away: 100, home: 100 },
    lastPitchFeedback: null,
    lastBallLanding: null,
    cardState: style === 'cards' ? createInitialCardState() : undefined,
    bases: emptyBases(),
    away: {
      teamId: awayTeam.id,
      pitcherId: awayPitcher.id,
      usedPitcherIds: [awayPitcher.id],
      batterIndex: 0,
      runs: 0,
      hits: 0,
      errors: 0,
      inningScores: [0],
    },
    home: {
      teamId: homeTeam.id,
      pitcherId: homePitcher.id,
      usedPitcherIds: [homePitcher.id],
      batterIndex: 0,
      runs: 0,
      hits: 0,
      errors: 0,
      inningScores: [],
    },
    batterStats: {
      ...initBatterStatsMap(awayTeam),
      ...initBatterStatsMap(homeTeam),
    },
    pitcherStats: {
      ...initPitcherStatsMap(awayTeam, awayPitcherIdx),
      ...initPitcherStatsMap(homeTeam, homePitcherIdx),
    },
    playLog: [],
    lastPlay: null,
    isFinished: false,
    winnerSide: null,
    isWalkOff: false,
  };
}

export function getCurrentBatter(state: GameState): Batter {
  const battingSlice = state.half === 'top' ? state.away : state.home;
  const team = getTeamById(battingSlice.teamId);
  return team.lineup[battingSlice.batterIndex];
}

export function getCurrentPitcher(state: GameState): Pitcher {
  const fieldingSlice = state.half === 'top' ? state.home : state.away;
  const team = getTeamById(fieldingSlice.teamId);
  return team.pitchers.find((p) => p.id === fieldingSlice.pitcherId) ?? team.pitchers[0];
}

export function getCurrentBattingTeam(state: GameState): Team {
  const battingSlice = state.half === 'top' ? state.away : state.home;
  return getTeamById(battingSlice.teamId);
}

export function getCurrentFieldingTeam(state: GameState): Team {
  const fieldingSlice = state.half === 'top' ? state.home : state.away;
  return getTeamById(fieldingSlice.teamId);
}

export function isAiTurn(state: GameState): boolean {
  if (state.isFinished || state.mode !== 'ai') return false;
  const battingSide = state.half === 'top' ? 'away' : 'home';
  return battingSide !== state.userSide;
}

export function getAvailableRelievers(state: GameState, side: 'away' | 'home'): Pitcher[] {
  const slice = state[side];
  const team = getTeamById(slice.teamId);
  const used = new Set(slice.usedPitcherIds ?? [slice.pitcherId]);
  return team.pitchers.filter((p) => p.id !== slice.pitcherId && !used.has(p.id));
}

export function changePitcher(
  state: GameState,
  side: 'away' | 'home',
  newPitcherId: string,
): GameState {
  if (state.isFinished) {
    throw new Error('No se puede relevar lanzador con el partido finalizado.');
  }
  const slice = state[side];
  const team = getTeamById(slice.teamId);
  const target = team.pitchers.find((p) => p.id === newPitcherId);
  if (!target) {
    throw new Error(`El lanzador ${newPitcherId} no pertenece al roster de ${team.shortName}.`);
  }
  if (slice.pitcherId === newPitcherId) {
    throw new Error('El lanzador seleccionado ya se encuentra en la loma.');
  }
  const usedList = slice.usedPitcherIds ?? [slice.pitcherId];
  if (usedList.includes(newPitcherId)) {
    throw new Error(`${target.name} ya fue retirado del juego y no puede reingresar.`);
  }

  const nextPitcherStats = clonePitcherStats(state.pitcherStats);
  if (!nextPitcherStats[newPitcherId]) {
    nextPitcherStats[newPitcherId] = createEmptyPitcherStat(newPitcherId, team.id);
  }

  return {
    ...state,
    [side]: {
      ...slice,
      pitcherId: newPitcherId,
      usedPitcherIds: [...usedList, newPitcherId],
    },
    pitcherStamina: {
      ...state.pitcherStamina,
      [side]: 100,
    },
    pitcherStats: nextPitcherStats,
  };
}

export function getKeySituation(state: GameState): string | null {
  if (state.isFinished) return null;
  if (state.bases.first && state.bases.second && state.bases.third) {
    return 'Bases Llenas';
  }
  const runnersOnBase =
    (state.bases.first ? 1 : 0) + (state.bases.second ? 1 : 0) + (state.bases.third ? 1 : 0);
  if (state.half === 'bottom' && state.inning >= state.totalInnings) {
    const deficit = state.away.runs - state.home.runs;
    if (deficit >= 0 && deficit <= runnersOnBase) {
      return 'Walk-Off en Puerta';
    }
  }
  if (state.inning > state.totalInnings) {
    return 'Extra Innings';
  }
  if (state.inning === state.totalInnings) {
    const battingRuns = state.half === 'top' ? state.away.runs : state.home.runs;
    const fieldingRuns = state.half === 'top' ? state.home.runs : state.away.runs;
    const deficit = fieldingRuns - battingRuns;
    if (deficit > 0 && deficit <= runnersOnBase) {
      return 'Empate en Base';
    }
  }
  return null;
}

export function getGameMvp(state: GameState): GameMvpSummary | null {
  if (!state.isFinished || !state.winnerSide) return null;
  const winSlice = state[state.winnerSide];
  const winTeam = getTeamById(winSlice.teamId);

  let bestBatter: { name: string; score: number; summary: string } | null = null;
  for (const batter of winTeam.lineup) {
    const st = state.batterStats[batter.id];
    if (!st) continue;
    const score =
      st.h * 2 +
      st.doubles +
      st.triples * 2 +
      st.hr * 4 +
      st.rbi * 2.5 +
      st.r * 1.5 +
      st.bb * 0.8;
    if (!bestBatter || score > bestBatter.score) {
      const extras: string[] = [`${st.h}-${st.ab}`];
      if (st.hr > 0) extras.push(`${st.hr} HR`);
      if (st.rbi > 0) extras.push(`${st.rbi} RBI`);
      if (st.r > 0) extras.push(`${st.r} C`);
      bestBatter = { name: batter.name, score, summary: extras.join(' • ') };
    }
  }

  let bestPitcher: { name: string; score: number; summary: string } | null = null;
  const usedIds = winSlice.usedPitcherIds ?? [winSlice.pitcherId];
  for (const pId of usedIds) {
    const pInfo = winTeam.pitchers.find((p) => p.id === pId);
    const st = state.pitcherStats[pId];
    if (!pInfo || !st) continue;
    const score = (st.outsRecorded / 3) * 2 + st.so * 1.2 - st.r * 1.8;
    if (!bestPitcher || score > bestPitcher.score) {
      bestPitcher = {
        name: pInfo.name,
        score,
        summary: `${formatInningsPitched(st.outsRecorded)} IP • ${st.so} SO • ${st.r} C`,
      };
    }
  }

  if (bestPitcher && (!bestBatter || bestPitcher.score > bestBatter.score)) {
    return {
      playerName: bestPitcher.name,
      teamShortName: winTeam.shortName,
      role: 'Lanzador',
      summary: bestPitcher.summary,
    };
  }
  if (!bestBatter) return null;
  return {
    playerName: bestBatter.name,
    teamShortName: winTeam.shortName,
    role: 'Bateador',
    summary: bestBatter.summary,
  };
}

function toRunner(batter: Batter): RunnerOnBase {
  return {
    playerId: batter.id,
    playerName: batter.name,
    playerNumber: batter.number,
  };
}

function cloneBatterStats(map: Record<string, BatterStats>): Record<string, BatterStats> {
  const next: Record<string, BatterStats> = {};
  for (const [k, v] of Object.entries(map)) {
    next[k] = { ...v };
  }
  return next;
}

function clonePitcherStats(map: Record<string, PitcherStats>): Record<string, PitcherStats> {
  const next: Record<string, PitcherStats> = {};
  for (const [k, v] of Object.entries(map)) {
    next[k] = { ...v };
  }
  return next;
}

function buildDescription(
  batterName: string,
  effectiveCode: OutcomeCode,
  runsScored: number,
  outsAfter: number,
  isWalkOff: boolean,
  fallbackFromCode?: OutcomeCode,
  customStatsSuffix?: string,
): string {
  const runText =
    runsScored === 1
      ? ' ¡Anota 1 carrera!'
      : runsScored > 1
        ? ` ¡Anotan ${runsScored} carreras!`
        : '';
  const walkOffText = isWalkOff ? ' ¡WALK-OFF DE VICTORIA!' : '';
  const statTag = customStatsSuffix ? ` (${customStatsSuffix})` : '';

  switch (effectiveCode) {
    case 'HR':
      return `¡JONRÓN de ${batterName}! La saca del parque.${statTag}${runText}${walkOffText}`;
    case '3B':
      return `¡TRIPLE de ${batterName} hasta la tercera colchoneta!${statTag}${runText}${walkOffText}`;
    case '2B':
      return `¡DOBLE de ${batterName} contra la barda!${statTag}${runText}${walkOffText}`;
    case '1B':
      return `Sencillo limpio de ${batterName}.${statTag}${runText}${walkOffText}`;
    case 'BB':
      return `Base por bolas para ${batterName}.${runText}${walkOffText}`;
    case 'SO':
      return `¡Ponche! ${batterName} se va retirado (Out ${outsAfter}).`;
    case 'FO':
      return fallbackFromCode === 'SF'
        ? `Fly out de ${batterName} al jardín (sin corredor anotando, Out ${outsAfter}).`
        : `Fly out de ${batterName} a los jardines (Out ${outsAfter}).`;
    case 'PO':
      return `Pop out de ${batterName} en el cuadro (Out ${outsAfter}).`;
    case 'GO':
      return fallbackFromCode === 'DP'
        ? `Roletazo de ${batterName}, out en la inicial (Out ${outsAfter}).`
        : `Ground out de ${batterName} por el cuadro (Out ${outsAfter}).`;
    case 'DP':
      return `¡DOBLE PLAY! Rola de ${batterName} para dos outs.${runText}${walkOffText}`;
    case 'SF':
      return `Fly de sacrificio de ${batterName}. ¡Pisa y corre desde tercera!${runText}${walkOffText}`;
    case 'ERR':
      return `¡ERROR DEL CUADRO! ${batterName} llega a primera por pifia defensiva.${runText}${walkOffText}`;
    case 'HBP':
      return `¡Pelotazo! ${batterName} recibe el golpe y camina a primera.${runText}${walkOffText}`;
    case 'WP':
      return `¡Wild Pitch! Se escapa la pelota y avanzan los corredores.${runText}${walkOffText}`;
    case 'BUNT':
      return fallbackFromCode === 'BUNT'
        ? `Toque fallido de ${batterName}, out en primera (Out ${outsAfter}).`
        : `Toque de sacrificio de ${batterName}, avanzan los corredores (Out ${outsAfter}).${runText}${walkOffText}`;
  }
}

export interface ApplyOutcomeMeta {
  outcome: PlayOutcomeSummary;
  cardTag?: string;
  cardTitle?: string;
  cardEmoji?: string;
  isJoker?: boolean;
  tacticalNote?: string;
  pitchFeedback?: PitchFeedback | null;
  ballLanding?: BallLanding | null;
  pitchThrown?: boolean;
  advanceBatter?: boolean;
  extraFieldingErrors?: number;
  customStaminaDrain?: number;
  customDescription?: string;
  customStatsSuffix?: string;
}

export function applyOutcomeCode(
  state: GameState,
  code: OutcomeCode,
  meta: ApplyOutcomeMeta,
): { nextState: GameState; playEvent: PlayLogEntry } {
  return applyOutcomeToState(state, code, meta);
}

function applyOutcomeToState(
  state: GameState,
  code: OutcomeCode,
  meta: ApplyOutcomeMeta,
): { nextState: GameState; playEvent: PlayLogEntry } {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }

  const battingSide: 'away' | 'home' = state.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = state.half === 'top' ? 'home' : 'away';

  const battingSlice = {
    ...state[battingSide],
    inningScores: [...state[battingSide].inningScores],
  };
  const fieldingSlice = {
    ...state[fieldingSide],
    inningScores: [...state[fieldingSide].inningScores],
  };

  const battingTeam = getTeamById(battingSlice.teamId);
  const fieldingTeam = getTeamById(fieldingSlice.teamId);
  const batter = battingTeam.lineup[battingSlice.batterIndex];
  const pitcher =
    fieldingTeam.pitchers.find((p) => p.id === fieldingSlice.pitcherId) ?? fieldingTeam.pitchers[0];

  const batterStats = cloneBatterStats(state.batterStats);
  const pitcherStats = clonePitcherStats(state.pitcherStats);
  const bStat = batterStats[batter.id];
  const pStat = pitcherStats[pitcher.id] ?? createEmptyPitcherStat(pitcher.id, fieldingTeam.id);
  pitcherStats[pitcher.id] = pStat;

  const prevBases: BasesState = {
    first: state.bases.first ? { ...state.bases.first } : null,
    second: state.bases.second ? { ...state.bases.second } : null,
    third: state.bases.third ? { ...state.bases.third } : null,
  };
  let nextBases: BasesState = {
    first: prevBases.first ? { ...prevBases.first } : null,
    second: prevBases.second ? { ...prevBases.second } : null,
    third: prevBases.third ? { ...prevBases.third } : null,
  };

  const scorers: RunnerOnBase[] = [];
  let effectiveCode: OutcomeCode = code;
  let outsAdded = 0;
  let rbi = 0;
  let isHit = false;

  const runnerBatter = toRunner(batter);

  switch (code) {
    case '1B': {
      bStat.ab += 1;
      bStat.h += 1;
      pStat.h += 1;
      isHit = true;
      if (prevBases.third) scorers.push(prevBases.third);
      nextBases = {
        first: runnerBatter,
        second: prevBases.first ? { ...prevBases.first } : null,
        third: prevBases.second ? { ...prevBases.second } : null,
      };
      rbi = scorers.length;
      break;
    }
    case '2B': {
      bStat.ab += 1;
      bStat.h += 1;
      bStat.doubles += 1;
      pStat.h += 1;
      isHit = true;
      if (prevBases.third) scorers.push(prevBases.third);
      if (prevBases.second) scorers.push(prevBases.second);
      nextBases = {
        first: null,
        second: runnerBatter,
        third: prevBases.first ? { ...prevBases.first } : null,
      };
      rbi = scorers.length;
      break;
    }
    case '3B': {
      bStat.ab += 1;
      bStat.h += 1;
      bStat.triples += 1;
      pStat.h += 1;
      isHit = true;
      if (prevBases.third) scorers.push(prevBases.third);
      if (prevBases.second) scorers.push(prevBases.second);
      if (prevBases.first) scorers.push(prevBases.first);
      nextBases = {
        first: null,
        second: null,
        third: runnerBatter,
      };
      rbi = scorers.length;
      break;
    }
    case 'HR': {
      bStat.ab += 1;
      bStat.h += 1;
      bStat.hr += 1;
      pStat.h += 1;
      pStat.hr += 1;
      isHit = true;
      if (prevBases.third) scorers.push(prevBases.third);
      if (prevBases.second) scorers.push(prevBases.second);
      if (prevBases.first) scorers.push(prevBases.first);
      scorers.push(runnerBatter);
      nextBases = emptyBases();
      rbi = scorers.length;
      break;
    }
    case 'BB': {
      bStat.bb += 1;
      pStat.bb += 1;
      if (!prevBases.first) {
        nextBases = {
          first: runnerBatter,
          second: prevBases.second ? { ...prevBases.second } : null,
          third: prevBases.third ? { ...prevBases.third } : null,
        };
      } else if (!prevBases.second) {
        nextBases = {
          first: runnerBatter,
          second: { ...prevBases.first },
          third: prevBases.third ? { ...prevBases.third } : null,
        };
      } else if (!prevBases.third) {
        nextBases = {
          first: runnerBatter,
          second: { ...prevBases.first },
          third: { ...prevBases.second },
        };
      } else {
        scorers.push(prevBases.third);
        nextBases = {
          first: runnerBatter,
          second: { ...prevBases.first },
          third: { ...prevBases.second },
        };
        rbi = 1;
      }
      break;
    }
    case 'DP': {
      bStat.ab += 1;
      if (prevBases.first !== null && state.outs < 2) {
        effectiveCode = 'DP';
        outsAdded = 2;
        if (state.outs + outsAdded < 3) {
          if (prevBases.third) {
            scorers.push(prevBases.third);
          }
          nextBases = {
            first: null,
            second: null,
            third: prevBases.second ? { ...prevBases.second } : null,
          };
        } else {
          nextBases = emptyBases();
        }
        rbi = 0;
      } else {
        effectiveCode = 'GO';
        outsAdded = 1;
      }
      break;
    }
    case 'SF': {
      if (prevBases.third !== null && state.outs < 2) {
        effectiveCode = 'SF';
        bStat.sf += 1;
        outsAdded = 1;
        scorers.push(prevBases.third);
        nextBases = {
          first: prevBases.first ? { ...prevBases.first } : null,
          second: prevBases.second ? { ...prevBases.second } : null,
          third: null,
        };
        rbi = 1;
      } else {
        effectiveCode = 'FO';
        bStat.ab += 1;
        outsAdded = 1;
      }
      break;
    }
    case 'SO': {
      bStat.ab += 1;
      bStat.so += 1;
      pStat.so += 1;
      outsAdded = 1;
      break;
    }
    case 'FO':
    case 'PO':
    case 'GO': {
      bStat.ab += 1;
      outsAdded = 1;
      break;
    }
    case 'ERR': {
      bStat.ab += 1;
      fieldingSlice.errors += 1;
      if (prevBases.third) scorers.push(prevBases.third);
      nextBases = {
        first: runnerBatter,
        second: prevBases.first ? { ...prevBases.first } : null,
        third: prevBases.second ? { ...prevBases.second } : null,
      };
      rbi = 0;
      break;
    }
    case 'HBP': {
      if (!prevBases.first) {
        nextBases = {
          first: runnerBatter,
          second: prevBases.second ? { ...prevBases.second } : null,
          third: prevBases.third ? { ...prevBases.third } : null,
        };
      } else if (!prevBases.second) {
        nextBases = {
          first: runnerBatter,
          second: { ...prevBases.first },
          third: prevBases.third ? { ...prevBases.third } : null,
        };
      } else if (!prevBases.third) {
        nextBases = {
          first: runnerBatter,
          second: { ...prevBases.first },
          third: { ...prevBases.second },
        };
      } else {
        scorers.push(prevBases.third);
        nextBases = {
          first: runnerBatter,
          second: { ...prevBases.first },
          third: { ...prevBases.second },
        };
        rbi = 1;
      }
      break;
    }
    case 'WP': {
      if (prevBases.third) scorers.push(prevBases.third);
      nextBases = {
        first: null,
        second: prevBases.first ? { ...prevBases.first } : null,
        third: prevBases.second ? { ...prevBases.second } : null,
      };
      rbi = 0;
      break;
    }
    case 'BUNT': {
      const hasRunner = Boolean(prevBases.first || prevBases.second || prevBases.third);
      if (hasRunner && state.outs < 2) {
        effectiveCode = 'BUNT';
        bStat.sf += 1;
        outsAdded = 1;
        if (prevBases.third) scorers.push(prevBases.third);
        nextBases = {
          first: null,
          second: prevBases.first ? { ...prevBases.first } : null,
          third: prevBases.second ? { ...prevBases.second } : null,
        };
        rbi = scorers.length;
      } else {
        effectiveCode = 'GO';
        bStat.ab += 1;
        outsAdded = 1;
      }
      break;
    }
  }

  if (meta.extraFieldingErrors && meta.extraFieldingErrors > 0) {
    fieldingSlice.errors += meta.extraFieldingErrors;
  }

  const runsScored = scorers.length;
  for (const scorer of scorers) {
    if (batterStats[scorer.playerId]) {
      batterStats[scorer.playerId].r += 1;
    }
  }
  bStat.rbi += rbi;
  pStat.r += runsScored;
  pStat.outsRecorded += outsAdded;

  if (isHit) {
    battingSlice.hits += 1;
  }
  battingSlice.runs += runsScored;

  const inningIdx = state.inning - 1;
  while (battingSlice.inningScores.length <= inningIdx) {
    battingSlice.inningScores.push(0);
  }
  battingSlice.inningScores[inningIdx] += runsScored;

  // Avanzar turno al bat (salvo eventos como Wild Pitch o Perrito en el Campo)
  const shouldAdvanceBatter =
    meta.advanceBatter !== undefined ? meta.advanceBatter : code !== 'WP';
  if (shouldAdvanceBatter) {
    battingSlice.batterIndex = (battingSlice.batterIndex + 1) % battingTeam.lineup.length;
  }

  const newOuts = state.outs + outsAdded;

  const nextAway = battingSide === 'away' ? battingSlice : fieldingSlice;
  const nextHome = battingSide === 'home' ? battingSlice : fieldingSlice;

  let isFinished = false;
  let winnerSide: 'away' | 'home' | null = null;
  let isWalkOff = false;
  let nextInning = state.inning;
  let nextHalf = state.half;
  let finalOuts = newOuts;
  let finalBases = nextBases;

  if (
    state.half === 'bottom' &&
    state.inning >= state.totalInnings &&
    nextHome.runs > nextAway.runs
  ) {
    isFinished = true;
    winnerSide = 'home';
    isWalkOff = true;
  } else if (newOuts >= 3) {
    finalOuts = 0;
    finalBases = emptyBases();

    if (state.half === 'top') {
      if (state.inning >= state.totalInnings && nextHome.runs > nextAway.runs) {
        isFinished = true;
        winnerSide = 'home';
      } else {
        nextHalf = 'bottom';
        while (nextHome.inningScores.length < state.inning) {
          nextHome.inningScores.push(0);
        }
      }
    } else {
      if (state.inning >= state.totalInnings && nextHome.runs !== nextAway.runs) {
        isFinished = true;
        winnerSide = nextHome.runs > nextAway.runs ? 'home' : 'away';
      } else {
        nextInning = state.inning + 1;
        nextHalf = 'top';
        while (nextAway.inningScores.length < nextInning) {
          nextAway.inningScores.push(0);
        }
      }
    }
  }

  if (isFinished && winnerSide) {
    const winPitcherId = winnerSide === 'away' ? nextAway.pitcherId : nextHome.pitcherId;
    const losePitcherId = winnerSide === 'away' ? nextHome.pitcherId : nextAway.pitcherId;
    if (pitcherStats[winPitcherId]) pitcherStats[winPitcherId].w += 1;
    if (pitcherStats[losePitcherId]) pitcherStats[losePitcherId].l += 1;
  }

  const description =
    meta.customDescription ??
    buildDescription(
      batter.name,
      effectiveCode,
      runsScored,
      Math.min(newOuts, 3),
      isWalkOff,
      code !== effectiveCode ? code : undefined,
      meta.customStatsSuffix,
    );

  const nextSeq = (state.playSeq ?? state.playLog.length) + 1;

  const playEvent: PlayLogEntry = {
    id: `play-${nextSeq}`,
    inning: state.inning,
    half: state.half,
    battingTeamId: battingTeam.id,
    batterId: batter.id,
    batterName: batter.name,
    batterNumber: batter.number,
    pitcherId: pitcher.id,
    pitcherName: pitcher.name,
    outcome: meta.outcome,
    effectiveCode,
    cardTag: meta.cardTag,
    cardTitle: meta.cardTitle,
    cardEmoji: meta.cardEmoji,
    isJoker: meta.isJoker,
    tacticalNote: meta.tacticalNote,
    runsScored,
    rbi,
    outsAfter: Math.min(newOuts, 3),
    description,
    isWalkOff,
    previousBases: prevBases,
    scorers,
  };

  const staminaDrain =
    meta.customStaminaDrain ?? ((pitcher.ratings?.stamina ?? 80) >= 85 ? 1.15 : 1.45);
  const nextPitchCount = { ...(state.pitchCount ?? { away: 0, home: 0 }) };
  const nextStamina = { ...(state.pitcherStamina ?? { away: 100, home: 100 }) };
  if (meta.pitchThrown || meta.customStaminaDrain !== undefined) {
    nextPitchCount[fieldingSide] += 1;
    nextStamina[fieldingSide] = Math.max(15, Number((nextStamina[fieldingSide] - staminaDrain).toFixed(1)));
  }

  const nextState: GameState = {
    ...state,
    playSeq: nextSeq,
    inning: nextInning,
    half: nextHalf,
    outs: finalOuts,
    balls: 0,
    strikes: 0,
    pitchCount: nextPitchCount,
    pitcherStamina: nextStamina,
    lastPitchFeedback: meta.pitchFeedback !== undefined ? meta.pitchFeedback : state.lastPitchFeedback,
    lastBallLanding: meta.ballLanding !== undefined ? meta.ballLanding : null,
    bases: finalBases,
    away: nextAway,
    home: nextHome,
    batterStats,
    pitcherStats,
    playLog: [playEvent, ...state.playLog],
    lastPlay: playEvent,
    isFinished,
    winnerSide,
    isWalkOff,
  };

  return { nextState, playEvent };
}

function consumePitchOnState(state: GameState, feedback: PitchFeedback): GameState {
  const fieldingSide: 'away' | 'home' = state.half === 'top' ? 'home' : 'away';
  const pitcher = getCurrentPitcher(state);
  const staminaDrain = (pitcher.ratings?.stamina ?? 80) >= 85 ? 1.15 : 1.45;
  const curCount = state.pitchCount ?? { away: 0, home: 0 };
  const curStam = state.pitcherStamina ?? { away: 100, home: 100 };
  return {
    ...state,
    pitchCount: {
      ...curCount,
      [fieldingSide]: curCount[fieldingSide] + 1,
    },
    pitcherStamina: {
      ...curStam,
      [fieldingSide]: Math.max(15, Number((curStam[fieldingSide] - staminaDrain).toFixed(1))),
    },
    lastPitchFeedback: feedback,
  };
}

export function applyPitchBall(
  state: GameState,
  feedback: PitchFeedback,
): { nextState: GameState; playEvent: PlayLogEntry | null } {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }
  if (state.balls + 1 >= 4) {
    const res = applyOutcomeToState(state, 'BB', {
      outcome: makeSyntheticOutcome('BB'),
      cardTag: 'BB',
      pitchFeedback: feedback,
      ballLanding: null,
      pitchThrown: true,
    });
    return { nextState: res.nextState, playEvent: res.playEvent };
  }
  const updated = consumePitchOnState(state, feedback);
  return {
    nextState: {
      ...updated,
      balls: state.balls + 1,
    },
    playEvent: null,
  };
}

export function applyPitchStrike(
  state: GameState,
  feedback: PitchFeedback,
  isFoul: boolean,
): { nextState: GameState; playEvent: PlayLogEntry | null } {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }
  if (isFoul && state.strikes >= 2) {
    const updated = consumePitchOnState(state, feedback);
    return {
      nextState: updated,
      playEvent: null,
    };
  }
  if (state.strikes + 1 >= 3) {
    const res = applyOutcomeToState(state, 'SO', {
      outcome: makeSyntheticOutcome('SO'),
      cardTag: 'SO',
      pitchFeedback: feedback,
      ballLanding: null,
      pitchThrown: true,
    });
    return { nextState: res.nextState, playEvent: res.playEvent };
  }
  const updated = consumePitchOnState(state, feedback);
  return {
    nextState: {
      ...updated,
      strikes: state.strikes + 1,
    },
    playEvent: null,
  };
}

export function applyPitchInPlay(
  state: GameState,
  code: OutcomeCode,
  feedback: PitchFeedback,
  landing: BallLanding | null,
): { nextState: GameState; playEvent: PlayLogEntry } {
  const parts: string[] = [];
  if (feedback.exitVelo) parts.push(`${feedback.exitVelo} MPH`);
  if (code === 'HR' && feedback.distanceFt) parts.push(`${feedback.distanceFt} ft`);
  return applyOutcomeToState(state, code, {
    outcome: makeSyntheticOutcome(code),
    cardTag: code,
    pitchFeedback: feedback,
    ballLanding: landing,
    pitchThrown: true,
    customStatsSuffix: parts.length ? parts.join(' • ') : undefined,
  });
}

export function applyStolenBaseAttempt(
  state: GameState,
  successRoll?: number,
): { nextState: GameState; safe: boolean; description: string } {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }
  const battingSide: 'away' | 'home' = state.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = state.half === 'top' ? 'home' : 'away';
  const battingTeam = getTeamById(state[battingSide].teamId);
  const fieldingTeam = getTeamById(state[fieldingSide].teamId);

  // Priorizar robo de 1B->2B si 2B está libre, o 2B->3B si 3B está libre
  const stealingFrom: 'first' | 'second' | null =
    state.bases.first && !state.bases.second
      ? 'first'
      : state.bases.second && !state.bases.third
        ? 'second'
        : null;

  if (!stealingFrom) {
    return {
      nextState: state,
      safe: false,
      description: 'No hay base libre para intentar robo.',
    };
  }

  const runner = state.bases[stealingFrom]!;
  const batterObj = battingTeam.lineup.find((b) => b.id === runner.playerId);
  const speed = batterObj?.ratings?.speed ?? 72;
  const catcher = fieldingTeam.lineup.find((b) => b.position === 'C');
  const catcherDefense = catcher?.ratings?.power ?? 72;

  const baseChance = stealingFrom === 'first' ? 0.68 : 0.54;
  const prob = Math.max(0.28, Math.min(0.9, baseChance + (speed - catcherDefense) * 0.006));
  const roll = successRoll ?? Math.random();
  const safe = roll <= prob;

  const targetBaseLabel = stealingFrom === 'first' ? '2ª' : '3ª';

  if (safe) {
    const nextBases: BasesState = {
      first: stealingFrom === 'first' ? null : state.bases.first,
      second: stealingFrom === 'first' ? { ...runner } : null,
      third: stealingFrom === 'second' ? { ...runner } : state.bases.third,
    };
    const desc = `¡ROBO DE BASE! ${runner.playerName} llega quieto a ${targetBaseLabel}.`;
    return {
      nextState: {
        ...state,
        bases: nextBases,
      },
      safe: true,
      description: desc,
    };
  }

  // Out en intento de robo
  const pitcher = getCurrentPitcher(state);
  const pitcherStats = clonePitcherStats(state.pitcherStats);
  if (pitcherStats[pitcher.id]) {
    pitcherStats[pitcher.id].outsRecorded += 1;
  }

  const nextOuts = state.outs + 1;
  let finalOuts = nextOuts;
  let finalBases: BasesState = {
    ...state.bases,
    [stealingFrom]: null,
  };
  let nextInning = state.inning;
  let nextHalf = state.half;
  let isFinished = false;
  let winnerSide: 'away' | 'home' | null = null;
  let nextBalls = state.balls;
  let nextStrikes = state.strikes;

  const nextAway = { ...state.away, inningScores: [...state.away.inningScores] };
  const nextHome = { ...state.home, inningScores: [...state.home.inningScores] };

  if (nextOuts >= 3) {
    finalOuts = 0;
    finalBases = emptyBases();
    nextBalls = 0;
    nextStrikes = 0;

    if (state.half === 'top') {
      if (state.inning >= state.totalInnings && nextHome.runs > nextAway.runs) {
        isFinished = true;
        winnerSide = 'home';
      } else {
        nextHalf = 'bottom';
        while (nextHome.inningScores.length < state.inning) {
          nextHome.inningScores.push(0);
        }
      }
    } else {
      if (state.inning >= state.totalInnings && nextHome.runs !== nextAway.runs) {
        isFinished = true;
        winnerSide = nextHome.runs > nextAway.runs ? 'home' : 'away';
      } else {
        nextInning = state.inning + 1;
        nextHalf = 'top';
        while (nextAway.inningScores.length < nextInning) {
          nextAway.inningScores.push(0);
        }
      }
    }
  }

  if (isFinished && winnerSide) {
    const winPitcherId = winnerSide === 'away' ? nextAway.pitcherId : nextHome.pitcherId;
    const losePitcherId = winnerSide === 'away' ? nextHome.pitcherId : nextAway.pitcherId;
    if (pitcherStats[winPitcherId]) pitcherStats[winPitcherId].w += 1;
    if (pitcherStats[losePitcherId]) pitcherStats[losePitcherId].l += 1;
  }

  const desc = `¡Atrapado robando ${targetBaseLabel}! ${runner.playerName} es out (Out ${Math.min(nextOuts, 3)}).`;
  return {
    nextState: {
      ...state,
      inning: nextInning,
      half: nextHalf,
      outs: finalOuts,
      balls: nextBalls,
      strikes: nextStrikes,
      bases: finalBases,
      away: nextAway,
      home: nextHome,
      pitcherStats,
      isFinished,
      winnerSide,
    },
    safe: false,
    description: desc,
  };
}

export function getStealTargetInfo(state: GameState): {
  canSteal: boolean;
  stealingFrom: 'first' | 'second' | null;
  targetBaseLabel: string;
  probability: number;
  runnerName: string | null;
} {
  const battingSide: 'away' | 'home' = state.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = state.half === 'top' ? 'home' : 'away';
  const battingTeam = getTeamById(state[battingSide].teamId);
  const fieldingTeam = getTeamById(state[fieldingSide].teamId);

  const stealingFrom: 'first' | 'second' | null =
    state.bases.first && !state.bases.second
      ? 'first'
      : state.bases.second && !state.bases.third
        ? 'second'
        : null;

  if (!stealingFrom) {
    return {
      canSteal: false,
      stealingFrom: null,
      targetBaseLabel: '',
      probability: 0,
      runnerName: null,
    };
  }

  const runner = state.bases[stealingFrom]!;
  const batterObj = battingTeam.lineup.find((b) => b.id === runner.playerId);
  const speed = batterObj?.ratings?.speed ?? 72;
  const catcher = fieldingTeam.lineup.find((b) => b.position === 'C');
  const catcherDefense = catcher?.ratings?.power ?? 72;
  const baseChance = stealingFrom === 'first' ? 0.68 : 0.54;
  const probability = Math.max(0.28, Math.min(0.9, baseChance + (speed - catcherDefense) * 0.006));

  return {
    canSteal: true,
    stealingFrom,
    targetBaseLabel: stealingFrom === 'first' ? '2ª' : '3ª',
    probability,
    runnerName: runner.playerName,
  };
}

export function formatBattingAvg(ab: number, h: number): string {
  if (ab === 0) return '.000';
  const avg = h / ab;
  if (avg >= 1) return '1.000';
  return avg.toFixed(3).replace(/^0/, '');
}

export function formatInningsPitched(outsRecorded: number): string {
  const full = Math.floor(outsRecorded / 3);
  const rem = outsRecorded % 3;
  return `${full}.${rem}`;
}

export function formatEra(runs: number, outsRecorded: number, totalInnings = 9): string {
  if (outsRecorded === 0) return runs > 0 ? '∞' : '0.00';
  const ip = outsRecorded / 3;
  return ((runs * totalInnings) / ip).toFixed(2);
}
