import { TEAM_BY_ID } from '../data/leagueTeams';
import { createInitialCardState } from '../engine/cardEngine';
import type { AiSpeed, GameState, SeasonState } from '../types/baseball';

const SEASON_KEY = 'beisbol-de-barrio:season:v2';
const QUICK_GAME_KEY = 'beisbol-de-barrio:active-game:v2';
const SOUND_KEY = 'beisbol-de-barrio:sound:v2';
const MUSIC_KEY = 'beisbol-de-barrio:music:v2';
const VENDORS_KEY = 'beisbol-de-barrio:vendors:v2';
const AI_SPEED_KEY = 'beisbol-de-barrio:ai-speed:v2';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidGameState(raw: unknown): raw is GameState {
  if (!isRecord(raw)) return false;
  if (typeof raw.id !== 'string') return false;
  if (!isRecord(raw.away) || !isRecord(raw.home)) return false;
  if (typeof raw.away.teamId !== 'string' || typeof raw.home.teamId !== 'string') return false;
  if (!TEAM_BY_ID[raw.away.teamId] || !TEAM_BY_ID[raw.home.teamId]) return false;
  if (!isRecord(raw.batterStats) || !isRecord(raw.pitcherStats)) return false;
  if (!Array.isArray(raw.playLog) || !isRecord(raw.bases)) return false;
  return true;
}

function normalizeGameState(game: GameState): GameState {
  return {
    ...game,
    gameplayStyle: 'cards',
    cardState: game.cardState ?? createInitialCardState(),
    seasonGameId: game.seasonGameId ?? null,
    playSeq: game.playSeq ?? game.playLog.length,
    away: {
      ...game.away,
      usedPitcherIds: game.away.usedPitcherIds ?? [game.away.pitcherId],
    },
    home: {
      ...game.home,
      usedPitcherIds: game.home.usedPitcherIds ?? [game.home.pitcherId],
    },
  };
}

function isValidSeasonState(raw: unknown): raw is SeasonState {
  if (!isRecord(raw)) return false;
  if (typeof raw.id !== 'string' || typeof raw.userTeamId !== 'string') return false;
  if (!TEAM_BY_ID[raw.userTeamId]) return false;
  if (!isRecord(raw.standings) || !Array.isArray(raw.schedule)) return false;
  if (!isRecord(raw.batterStats) || !isRecord(raw.pitcherStats)) return false;
  return true;
}

export function saveSeason(season: SeasonState | null): void {
  try {
    if (!season) {
      localStorage.removeItem(SEASON_KEY);
      return;
    }
    localStorage.setItem(SEASON_KEY, JSON.stringify(season));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSeason(): SeasonState | null {
  try {
    const raw = localStorage.getItem(SEASON_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSeasonState(parsed)) return null;
    return {
      ...parsed,
      gameplayStyle: 'cards',
    };
  } catch {
    return null;
  }
}

export function saveActiveGame(game: GameState | null): void {
  try {
    if (!game) {
      localStorage.removeItem(QUICK_GAME_KEY);
      return;
    }
    localStorage.setItem(QUICK_GAME_KEY, JSON.stringify(game));
  } catch {
    // Ignore
  }
}

export function loadActiveGame(): GameState | null {
  try {
    const raw = localStorage.getItem(QUICK_GAME_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidGameState(parsed)) return null;
    return normalizeGameState(parsed);
  } catch {
    return null;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    return raw !== '0';
  } catch {
    return true;
  }
}

export function saveMusicEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(MUSIC_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function loadMusicEnabled(): boolean {
  try {
    const raw = localStorage.getItem(MUSIC_KEY);
    return raw !== '0';
  } catch {
    return true;
  }
}

export function saveVendorsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(VENDORS_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function loadVendorsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(VENDORS_KEY);
    return raw !== '0';
  } catch {
    return true;
  }
}

export function saveAiSpeed(speed: AiSpeed): void {
  try {
    localStorage.setItem(AI_SPEED_KEY, speed);
  } catch {
    // Ignore
  }
}

export function loadAiSpeed(): AiSpeed {
  try {
    const raw = localStorage.getItem(AI_SPEED_KEY);
    return raw === 'fast' ? 'fast' : 'normal';
  } catch {
    return 'normal';
  }
}
