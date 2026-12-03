import {
  ClipboardList,
  Home,
  ListOrdered,
  LogOut,
  Music,
  Pause,
  Shield,
  Table2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimeCutIn, type AnimeCutInEvent } from './components/AnimeCutIn';
import { BaseballBoard } from './components/BaseballBoard';
import { BoxScoreModal } from './components/BoxScoreModal';
import { BullpenModal } from './components/BullpenModal';
import { DiceRoller, PlayByPlayFeed } from './components/DiceRoller';
import { DiceTablePanel } from './components/DiceTablePanel';
import { LineupSidebar } from './components/LineupSidebar';
import { MainMenu } from './components/MainMenu';
import { SeasonHub } from './components/SeasonHub';
import { ShowFieldingView } from './components/ShowFieldingView';
import { ShowPlayfield } from './components/ShowPlayfield';
import { getTeamById } from './data/lmpTeams';
import {
  applyDiceRoll,
  applyPitchInPlay,
  changePitcher,
  createGame,
  isAiTurn,
  rollDie,
  simulateHalfInning,
} from './engine/gameEngine';
import type {
  LiveFieldingOutcome,
  PendingFieldingPlay,
} from './engine/fieldingEngine';
import {
  createSeason,
  getPitcherRotationIndex,
  recordSeasonGameResult,
  simulateNextRound,
  simulateRemainingPlayoffs,
} from './engine/seasonEngine';
import type {
  AiSpeed,
  GameMode,
  GameplayStyle,
  GameState,
  PlayLogEntry,
  ScheduledGame,
  SeasonState,
} from './types/baseball';
import {
  playDiceRollSound,
  playOrganCharge,
  playOrganInningChange,
  playOutcomeSound,
  startStadiumMusicLoop,
  startVendorCallsLoop,
  stopStadiumMusicLoop,
  stopVendorCallsLoop,
  triggerOrganRiff,
  type VendorShoutEvent,
} from './utils/sound';
import {
  loadActiveGame,
  loadAiSpeed,
  loadMusicEnabled,
  loadSeason,
  loadSoundEnabled,
  loadVendorsEnabled,
  saveActiveGame,
  saveAiSpeed,
  saveMusicEnabled,
  saveSeason,
  saveSoundEnabled,
  saveVendorsEnabled,
} from './utils/storage';

type Screen = 'menu' | 'playing' | 'season';
type InfoTab = 'table' | 'log' | 'lineup';

function shouldRestorePlayingScreen(loadedGame: GameState | null): boolean {
  if (!loadedGame) return false;
  if (!loadedGame.isFinished) return true;
  return Boolean(loadedGame.seasonGameId);
}

export function App() {
  const [season, setSeason] = useState<SeasonState | null>(() => loadSeason());
  const [initialLoadedGame] = useState<GameState | null>(() => loadActiveGame());
  const [activeGame, setActiveGame] = useState<GameState | null>(initialLoadedGame);
  const [screen, setScreen] = useState<Screen>(() =>
    shouldRestorePlayingScreen(initialLoadedGame) ? 'playing' : 'menu',
  );

  const activeSeasonGameId = activeGame?.seasonGameId ?? null;
  const isShowMode = activeGame?.gameplayStyle === 'show';

  const [infoTab, setInfoTab] = useState<InfoTab>('table');
  const [stadiumDrawerOpen, setStadiumDrawerOpen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showBullpen, setShowBullpen] = useState(false);
  const [inFieldView, setInFieldView] = useState(false);
  const [pendingFielding, setPendingFielding] = useState<PendingFieldingPlay | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => loadMusicEnabled());
  const [vendorsEnabled, setVendorsEnabled] = useState<boolean>(() => loadVendorsEnabled());
  const [aiSpeed, setAiSpeed] = useState<AiSpeed>(() => loadAiSpeed());
  const [displayedDice, setDisplayedDice] = useState<[number, number]>([1, 1]);
  const [isRolling, setIsRolling] = useState(false);
  const [playPulseKey, setPlayPulseKey] = useState(0);
  const [showBoxScore, setShowBoxScore] = useState(false);
  const [vendorShout, setVendorShout] = useState<VendorShoutEvent | null>(null);
  const [cutInEvent, setCutInEvent] = useState<AnimeCutInEvent | null>(null);

  const rollLockRef = useRef(false);
  const rollTimeoutRef = useRef<number | null>(null);
  const fieldReturnTimerRef = useRef<number | null>(null);
  const cutInTimerRef = useRef<number | null>(null);
  const cutInSeqRef = useRef(0);
  const activeGameRef = useRef<GameState | null>(activeGame);

  useEffect(() => {
    activeGameRef.current = activeGame;
    saveActiveGame(activeGame);
  }, [activeGame]);

  useEffect(() => {
    saveSeason(season);
  }, [season]);

  useEffect(() => {
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    saveVendorsEnabled(vendorsEnabled);
  }, [vendorsEnabled]);

  useEffect(() => {
    saveAiSpeed(aiSpeed);
  }, [aiSpeed]);

  useEffect(() => {
    saveMusicEnabled(musicEnabled);
    if (screen === 'playing' && musicEnabled) {
      startStadiumMusicLoop(true, soundEnabled);
    } else {
      stopStadiumMusicLoop(true);
    }
    return () => stopStadiumMusicLoop(true);
  }, [musicEnabled, soundEnabled, screen]);

  const cancelPendingRoll = useCallback(() => {
    if (rollTimeoutRef.current !== null) {
      window.clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = null;
    }
    if (fieldReturnTimerRef.current !== null) {
      window.clearTimeout(fieldReturnTimerRef.current);
      fieldReturnTimerRef.current = null;
    }
    if (cutInTimerRef.current !== null) {
      window.clearTimeout(cutInTimerRef.current);
      cutInTimerRef.current = null;
    }
    rollLockRef.current = false;
    setIsRolling(false);
    setInFieldView(false);
    setPendingFielding(null);
    setCutInEvent(null);
  }, []);

  const triggerCutIn = useCallback((evt: Omit<AnimeCutInEvent, 'id'>) => {
    if (cutInTimerRef.current !== null) {
      window.clearTimeout(cutInTimerRef.current);
    }
    const id = ++cutInSeqRef.current;
    setCutInEvent({ ...evt, id });
    cutInTimerRef.current = window.setTimeout(() => {
      cutInTimerRef.current = null;
      setCutInEvent((cur) => (cur?.id === id ? null : cur));
    }, 1150);
  }, []);

  useEffect(() => cancelPendingRoll, [cancelPendingRoll]);

  // Pregones aleatorios de vendedores del estadio
  useEffect(() => {
    let clearShoutTimer: number | null = null;
    if (screen === 'playing' && vendorsEnabled && activeGame && !activeGame.isFinished) {
      startVendorCallsLoop(true, soundEnabled, (evt) => {
        setVendorShout(evt);
        if (clearShoutTimer) window.clearTimeout(clearShoutTimer);
        clearShoutTimer = window.setTimeout(() => {
          setVendorShout(null);
        }, 2800);
      });
    } else {
      stopVendorCallsLoop();
      setVendorShout(null);
    }
    return () => {
      stopVendorCallsLoop();
      if (clearShoutTimer) window.clearTimeout(clearShoutTimer);
    };
  }, [screen, vendorsEnabled, soundEnabled, activeGame?.id, activeGame?.isFinished]);

  const executeRoll = useCallback(() => {
    const current = activeGameRef.current;
    if (!current || current.isFinished || rollLockRef.current || current.gameplayStyle === 'show') {
      return;
    }
    rollLockRef.current = true;
    setIsRolling(true);
    playDiceRollSound(soundEnabled);

    const finalD1 = rollDie();
    const finalD2 = rollDie();
    setDisplayedDice([rollDie(), rollDie()]);

    const delay = isAiTurn(current) ? (aiSpeed === 'fast' ? 220 : 520) : 340;

    rollTimeoutRef.current = window.setTimeout(() => {
      rollTimeoutRef.current = null;
      const latest = activeGameRef.current;
      if (!latest || latest.isFinished) {
        setIsRolling(false);
        rollLockRef.current = false;
        return;
      }

      const { nextState, playEvent } = applyDiceRoll(latest, finalD1, finalD2);
      setDisplayedDice([finalD1, finalD2]);
      setActiveGame(nextState);
      setPlayPulseKey((k) => k + 1);
      setIsRolling(false);
      rollLockRef.current = false;

      playOutcomeSound(
        playEvent.effectiveCode,
        soundEnabled,
        musicEnabled,
        nextState.isWalkOff,
      );
      if (
        !nextState.isFinished &&
        (nextState.half !== latest.half || nextState.inning !== latest.inning)
      ) {
        playOrganInningChange(musicEnabled);
      }
    }, delay);
  }, [aiSpeed, soundEnabled, musicEnabled]);

  useEffect(() => {
    if (screen !== 'playing' || !activeGame || activeGame.isFinished) return;
    if (activeGame.gameplayStyle === 'show') return;
    if (!isAiTurn(activeGame) || isRolling) return;

    const hadCelebration = Boolean(
      activeGame.lastPlay &&
        (activeGame.lastPlay.effectiveCode === 'HR' || activeGame.lastPlay.runsScored > 0),
    );
    const pauseMs = aiSpeed === 'fast' ? 750 : hadCelebration ? 2500 : 1900;
    const timer = window.setTimeout(() => {
      executeRoll();
    }, pauseMs);

    return () => window.clearTimeout(timer);
  }, [screen, activeGame, isRolling, aiSpeed, executeRoll]);

  useEffect(() => {
    if (screen !== 'playing' || !activeGame) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showBoxScore) {
          setShowBoxScore(false);
          return;
        }
        if (showBullpen) {
          setShowBullpen(false);
          return;
        }
        if (showExitConfirm) {
          setShowExitConfirm(false);
          return;
        }
        if (stadiumDrawerOpen) {
          setStadiumDrawerOpen(false);
        }
        return;
      }
      if (activeGame.gameplayStyle === 'show') return;
      if (activeGame.isFinished || showBoxScore || showExitConfirm) return;
      if (e.code === 'Space' && !isAiTurn(activeGame)) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'SELECT' ||
          tag === 'TEXTAREA' ||
          tag === 'BUTTON' ||
          tag === 'A'
        ) {
          return;
        }
        e.preventDefault();
        executeRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, activeGame, showBoxScore, showBullpen, showExitConfirm, stadiumDrawerOpen, executeRoll]);

  const handleSimulateHalfInning = () => {
    const prev = activeGameRef.current;
    if (!prev || prev.isFinished || rollLockRef.current || isRolling) return;
    cancelPendingRoll();
    const next = simulateHalfInning(prev);
    setActiveGame(next);
    setPlayPulseKey((k) => k + 1);
    if (next.lastPlay) {
      setDisplayedDice([next.lastPlay.d1, next.lastPlay.d2]);
    }
    if (next.isWalkOff) {
      playOrganCharge(musicEnabled);
    } else if (!next.isFinished && (next.half !== prev.half || next.inning !== prev.inning)) {
      playOrganInningChange(musicEnabled);
    }
  };

  const handleChangePitcher = (side: 'away' | 'home', newPitcherId: string) => {
    const prev = activeGameRef.current;
    if (!prev || prev.isFinished || rollLockRef.current) return;
    const next = changePitcher(prev, side, newPitcherId);
    setActiveGame(next);
  };

  const handleShowPlayInField = useCallback((nextState: GameState, playEvent: PlayLogEntry) => {
    setActiveGame(nextState);
    setPlayPulseKey((k) => k + 1);
    setInFieldView(true);
    if (fieldReturnTimerRef.current !== null) {
      window.clearTimeout(fieldReturnTimerRef.current);
    }
    if (!nextState.isFinished) {
      const durationMs = playEvent.effectiveCode === 'HR' ? 3300 : 2300;
      fieldReturnTimerRef.current = window.setTimeout(() => {
        fieldReturnTimerRef.current = null;
        setInFieldView(false);
      }, durationMs);
    }
  }, []);

  const handleResolveFielding = useCallback(
    (outcome: LiveFieldingOutcome) => {
      if (!pendingFielding) return;
      const base = pendingFielding.baseState;
      const prevHalf = base.half;
      const prevInning = base.inning;
      const curBattingTeam = getTeamById(
        base.half === 'top' ? base.away.teamId : base.home.teamId,
      );
      const curFieldingTeam = getTeamById(
        base.half === 'top' ? base.home.teamId : base.away.teamId,
      );

      const { nextState, playEvent } = applyPitchInPlay(
        base,
        outcome.code,
        pendingFielding.feedback,
        outcome.finalLanding,
      );

      if (nextState.isWalkOff) {
        triggerCutIn({
          label: '¡VICTORIA WALK-OFF!',
          sublabel: `${curBattingTeam.shortName} deja en el terreno al rival`,
          tone: 'walkoff',
          accentColor: curBattingTeam.accentColor,
          primaryColor: curBattingTeam.primaryColor,
        });
      } else if (outcome.isDivingCatch) {
        triggerCutIn({
          label: '¡ATRAPADÓN!',
          sublabel: outcome.playSummary,
          tone: 'perfect',
          accentColor: curFieldingTeam.accentColor,
          primaryColor: curFieldingTeam.primaryColor,
        });
      } else if (outcome.isDoublePlay) {
        triggerCutIn({
          label: '¡DOBLE PLAY!',
          sublabel: 'Dos outs en una jugada',
          tone: 'strikeout',
          accentColor: curFieldingTeam.accentColor,
          primaryColor: curFieldingTeam.primaryColor,
        });
      }

      playOutcomeSound(
        playEvent.effectiveCode,
        soundEnabled,
        musicEnabled,
        nextState.isWalkOff,
      );
      if (nextState.isWalkOff) {
        playOrganCharge(musicEnabled);
      } else if (!nextState.isFinished && (nextState.half !== prevHalf || nextState.inning !== prevInning)) {
        playOrganInningChange(musicEnabled);
      }

      setPendingFielding(null);
      setActiveGame(nextState);
      setPlayPulseKey((k) => k + 1);
      setInFieldView(false);
    },
    [pendingFielding, soundEnabled, musicEnabled, triggerCutIn],
  );

  const handleStartExhibition = (config: {
    awayTeamId: string;
    homeTeamId: string;
    mode: GameMode;
    gameplayStyle: GameplayStyle;
    userSide: 'away' | 'home';
    totalInnings: 3 | 5 | 9;
    pitcherIndices: { away: number; home: number };
  }) => {
    cancelPendingRoll();
    const game = createGame(getTeamById(config.awayTeamId), getTeamById(config.homeTeamId), {
      mode: config.mode,
      gameplayStyle: config.gameplayStyle,
      userSide: config.userSide,
      totalInnings: config.totalInnings,
      pitcherIndices: config.pitcherIndices,
      seasonGameId: null,
    });
    setActiveGame(game);
    setInfoTab(config.gameplayStyle === 'show' ? 'log' : 'table');
    setDisplayedDice([1, 1]);
    setPlayPulseKey(0);
    setStadiumDrawerOpen(false);
    setShowExitConfirm(false);
    setScreen('playing');
    if (musicEnabled) {
      triggerOrganRiff(true, soundEnabled);
    }
  };

  const handleRematch = () => {
    if (!activeGame) return;
    cancelPendingRoll();
    const game = createGame(getTeamById(activeGame.away.teamId), getTeamById(activeGame.home.teamId), {
      mode: activeGame.mode,
      gameplayStyle: activeGame.gameplayStyle ?? 'show',
      userSide: activeGame.userSide,
      totalInnings: activeGame.totalInnings,
      seasonGameId: null,
    });
    setActiveGame(game);
    setDisplayedDice([1, 1]);
    setPlayPulseKey(0);
    if (musicEnabled) {
      triggerOrganRiff(true, soundEnabled);
    }
  };

  const handleStartNewSeason = (config: {
    userTeamId: string;
    scheduleLength: 9 | 18;
    totalInnings: 3 | 5 | 9;
    gameplayStyle: GameplayStyle;
  }) => {
    cancelPendingRoll();
    const nextSeason = createSeason(
      config.userTeamId,
      config.scheduleLength,
      config.totalInnings,
      config.gameplayStyle,
    );
    setSeason(nextSeason);
    setActiveGame(null);
    setScreen('season');
  };

  const handlePlaySeasonGame = (scheduled: ScheduledGame) => {
    if (!season) return;
    cancelPendingRoll();
    const pIdx = getPitcherRotationIndex(scheduled.round);
    const userSide = scheduled.homeTeamId === season.userTeamId ? 'home' : 'away';
    const style = season.gameplayStyle ?? 'show';
    const game = createGame(getTeamById(scheduled.awayTeamId), getTeamById(scheduled.homeTeamId), {
      mode: 'ai',
      gameplayStyle: style,
      userSide,
      totalInnings: season.totalInnings,
      pitcherIndices: { away: pIdx, home: pIdx },
      gameId: scheduled.id,
      seasonGameId: scheduled.id,
    });
    setActiveGame(game);
    setInfoTab(style === 'show' ? 'log' : 'table');
    setDisplayedDice([1, 1]);
    setPlayPulseKey(0);
    setStadiumDrawerOpen(false);
    setShowExitConfirm(false);
    setScreen('playing');
    if (musicEnabled) {
      triggerOrganRiff(true, soundEnabled);
    }
  };

  const handleFinishAndReturnToSeason = () => {
    cancelPendingRoll();
    if (season && activeGame && activeGame.isFinished && activeSeasonGameId) {
      const updated = recordSeasonGameResult(season, activeSeasonGameId, activeGame);
      setSeason(updated);
    }
    setActiveGame(null);
    setShowExitConfirm(false);
    setScreen('season');
  };

  const handleRequestGoHome = () => {
    if (screen === 'playing' && activeGame) {
      if (activeGame.isFinished) {
        if (activeSeasonGameId) {
          handleFinishAndReturnToSeason();
        } else {
          cancelPendingRoll();
          setActiveGame(null);
          setScreen('menu');
        }
        return;
      }
      setShowExitConfirm(true);
      return;
    }
    setScreen('menu');
  };

  const handlePauseToHome = () => {
    cancelPendingRoll();
    setShowExitConfirm(false);
    setScreen('menu');
  };

  const handleAbandonGame = () => {
    cancelPendingRoll();
    const wasSeason = Boolean(season && activeSeasonGameId);
    setShowExitConfirm(false);
    setActiveGame(null);
    setScreen(wasSeason ? 'season' : 'menu');
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    if (next && screen === 'playing') {
      triggerOrganRiff(true, soundEnabled);
    } else if (!next) {
      stopStadiumMusicLoop(true);
    }
  };

  const currentFieldingSide: 'away' | 'home' =
    activeGame?.half === 'top' ? 'home' : 'away';

  return (
    <div className="min-h-screen text-slate-100">
      {/* Barra superior compacta en una sola fila */}
      <header className="pt-safe border-b border-slate-800/90 bg-[var(--bg-base)]/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[48px] max-w-[1440px] flex-nowrap items-center justify-between gap-1.5 px-2.5 py-1.5 sm:min-h-[56px] sm:gap-2 sm:px-4 sm:py-2">
          <button
            type="button"
            onClick={handleRequestGoHome}
            className="font-display flex shrink-0 cursor-pointer items-center gap-1.5 text-lg tracking-wider whitespace-nowrap text-white sm:gap-2 sm:text-xl"
            title="Volver al inicio"
          >
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
            <span>
              <span className="hidden sm:inline">TABLERO </span>BÉISBOL{' '}
              <span className="text-amber-400">LMP</span>
            </span>
          </button>

          <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-2">
            {screen === 'playing' && activeGame && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setInfoTab('lineup');
                    setStadiumDrawerOpen(true);
                  }}
                  aria-label="Ver Lineup"
                  title="Ver Lineup"
                  className={`hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 sm:flex sm:h-9 sm:px-3 ${
                    isShowMode ? '' : 'lg:hidden'
                  }`}
                >
                  <ListOrdered className="h-4 w-4 text-emerald-300" />
                  <span className="hidden sm:inline">Lineup</span>
                </button>

                {isShowMode && !activeGame.isFinished && (
                  <button
                    type="button"
                    onClick={() => setShowBullpen(true)}
                    aria-label="Abrir Bullpen"
                    title="Abrir Bullpen"
                    className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 sm:h-9 sm:px-3"
                  >
                    <Shield className="h-4 w-4 shrink-0 text-sky-300" />
                    <span className="hidden sm:inline">Bullpen</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setInfoTab((cur) => (isShowMode && cur === 'table' ? 'log' : cur));
                    setStadiumDrawerOpen((v) => !v);
                  }}
                  aria-label={
                    isShowMode
                      ? `Crónica (${activeGame.playLog.length})`
                      : 'Tabla 21, Crónica y Lineup'
                  }
                  title={isShowMode ? 'Crónica y Lineup' : 'Tabla 21 y Crónica'}
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 text-xs font-bold transition sm:h-9 sm:gap-1.5 sm:px-3 ${
                    stadiumDrawerOpen
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-slate-700 bg-[var(--bg-surface)] text-amber-200 hover:bg-slate-800'
                  }`}
                >
                  <Table2 className="h-4 w-4 shrink-0" />
                  <span className="font-mono-stats text-[10px] sm:hidden">
                    {activeGame.playLog.length}
                  </span>
                  <span className="hidden sm:inline">
                    {isShowMode
                      ? `Crónica (${activeGame.playLog.length})`
                      : 'Tabla 21 y Crónica'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowBoxScore(true)}
                  aria-label="Ver Box Score"
                  title="Ver Box Score"
                  className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-surface)] px-2 text-xs font-bold text-slate-200 hover:bg-slate-800 sm:h-9 sm:px-3"
                >
                  <ClipboardList className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="hidden sm:inline">Box Score</span>
                </button>

                {activeSeasonGameId && activeGame.isFinished ? (
                  <button
                    type="button"
                    onClick={handleFinishAndReturnToSeason}
                    aria-label="Guardar en Temporada"
                    title="Guardar en Temporada"
                    className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-300 sm:h-9 sm:px-3.5"
                  >
                    <Trophy className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Guardar en Temporada</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestGoHome}
                    aria-label="Volver al Inicio"
                    title="Volver al Inicio"
                    className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-surface)] px-2 text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white sm:h-9 sm:px-3"
                  >
                    <Home className="h-4 w-4 shrink-0 text-amber-300 sm:h-3.5 sm:w-3.5" />
                    <span className="hidden sm:inline">Inicio</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleToggleMusic}
              aria-label={musicEnabled ? 'Silenciar música de órgano' : 'Activar música de órgano'}
              className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 text-xs font-bold transition sm:h-9 sm:px-2.5 ${
                musicEnabled
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-[var(--bg-surface)] text-slate-300 hover:text-white'
              }`}
              title={musicEnabled ? 'Silenciar música de órgano' : 'Activar música de órgano'}
            >
              <Music className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">{musicEnabled ? 'Órgano ON' : 'Órgano OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={
                soundEnabled ? 'Silenciar efectos y afición' : 'Activar efectos y afición'
              }
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-[var(--bg-surface)] text-slate-300 hover:text-white sm:h-9 sm:w-9"
              title={soundEnabled ? 'Silenciar efectos y afición' : 'Activar efectos y afición'}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-amber-300" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {screen === 'menu' && (
        <MainMenu
          existingSeason={season}
          hasActiveGame={Boolean(activeGame && !activeGame.isFinished)}
          onResumeActiveGame={() => setScreen('playing')}
          onStartExhibition={handleStartExhibition}
          onContinueSeason={() => setScreen('season')}
          onStartNewSeason={handleStartNewSeason}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          musicEnabled={musicEnabled}
          onToggleMusic={handleToggleMusic}
          vendorsEnabled={vendorsEnabled}
          onToggleVendors={() => setVendorsEnabled((v) => !v)}
          aiSpeed={aiSpeed}
          onChangeAiSpeed={setAiSpeed}
          onClearAllData={() => {
            cancelPendingRoll();
            setSeason(null);
            setActiveGame(null);
          }}
        />
      )}

      {screen === 'season' && season && (
        <SeasonHub
          season={season}
          onPlayGame={handlePlaySeasonGame}
          onSimulateNextRound={() => setSeason((s) => (s ? simulateNextRound(s) : s))}
          onSimulatePlayoffs={() => setSeason((s) => (s ? simulateRemainingPlayoffs(s) : s))}
          onResetSeason={() => {
            cancelPendingRoll();
            setSeason(null);
            setActiveGame(null);
            setScreen('menu');
          }}
          onBackToMenu={() => setScreen('menu')}
        />
      )}

      {/* PANTALLA DE JUEGO: MLB THE SHOW (2.5D + TRANSICIÓN AL ESTADIO) O CLÁSICO 2D6 */}
      {screen === 'playing' && activeGame && (
        <main className="relative w-full overflow-hidden">
          {isShowMode && pendingFielding ? (
            <ShowFieldingView
              pending={pendingFielding}
              soundEnabled={soundEnabled}
              aiSpeed={aiSpeed}
              modalBlocked={showBoxScore || showBullpen || showExitConfirm || stadiumDrawerOpen}
              onResolve={handleResolveFielding}
            />
          ) : isShowMode && !inFieldView ? (
            <ShowPlayfield
              game={activeGame}
              soundEnabled={soundEnabled}
              musicEnabled={musicEnabled}
              aiSpeed={aiSpeed}
              modalBlocked={showBoxScore || showBullpen || showExitConfirm || stadiumDrawerOpen}
              onUpdateGame={setActiveGame}
              onPlayInField={handleShowPlayInField}
              onStartFielding={setPendingFielding}
              onCutIn={triggerCutIn}
              onOpenBullpen={() => setShowBullpen(true)}
              onOpenBoxScore={() => setShowBoxScore(true)}
              onRematch={!activeSeasonGameId ? handleRematch : undefined}
              onBackToMenu={activeSeasonGameId ? handleFinishAndReturnToSeason : handleAbandonGame}
              isSeasonGame={Boolean(activeSeasonGameId)}
            />
          ) : isShowMode ? (
            <BaseballBoard
              game={activeGame}
              playPulseKey={playPulseKey}
              vendorShout={vendorShout}
            />
          ) : (
            <div className="flex min-h-[calc(100dvh-48px)] flex-col justify-between bg-[var(--bg-base)] lg:block lg:min-h-0">
              <BaseballBoard
                game={activeGame}
                playPulseKey={playPulseKey}
                vendorShout={vendorShout}
              />

              {/* Controles clásicos 2d6 cuando gameplayStyle !== 'show' */}
              <div
                aria-live="polite"
                className="z-20 flex flex-col gap-2 px-2.5 pt-1.5 lg:pointer-events-none lg:absolute lg:bottom-3 lg:left-3 lg:max-w-md lg:p-0"
              >
                {activeGame.lastPlay && (
                  <div className="pointer-events-auto rounded-2xl border border-slate-700/80 bg-[var(--bg-surface)]/92 px-3.5 py-2 text-xs text-slate-200 shadow-2xl backdrop-blur-md">
                    <span className="font-mono-stats mr-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                      [{activeGame.lastPlay.d1}-{activeGame.lastPlay.d2}]
                    </span>
                    {activeGame.lastPlay.description}
                  </div>
                )}
              </div>

              <div className="pb-safe z-20 px-2.5 pt-1.5 lg:absolute lg:right-3 lg:bottom-3 lg:w-[325px] lg:p-0">
                <DiceRoller
                  game={activeGame}
                  displayedDice={displayedDice}
                  isRolling={isRolling}
                  aiSpeed={aiSpeed}
                  onChangeAiSpeed={setAiSpeed}
                  onRoll={executeRoll}
                  onSimulateHalfInning={handleSimulateHalfInning}
                  onChangePitcher={handleChangePitcher}
                  onOpenBoxScore={() => setShowBoxScore(true)}
                  onBackToMenu={
                    activeSeasonGameId ? handleFinishAndReturnToSeason : handleAbandonGame
                  }
                  onRematch={!activeSeasonGameId ? handleRematch : undefined}
                  isSeasonGame={Boolean(activeSeasonGameId)}
                  seasonBatters={activeSeasonGameId ? season?.batterStats : undefined}
                  seasonPitchers={activeSeasonGameId ? season?.pitcherStats : undefined}
                  compact
                />
              </div>
            </div>
          )}

          <AnimeCutIn event={cutInEvent} />

          {/* Costado Izquierdo: Lineup en Vivo (en modo clásico escritorio; en The Show bajo demanda) */}
          {!isShowMode && (
            <div className="z-20 hidden lg:absolute lg:top-3 lg:left-3 lg:block">
              <LineupSidebar
                game={activeGame}
                seasonBatters={activeSeasonGameId ? season?.batterStats : undefined}
              />
            </div>
          )}

          {/* En modo The Show durante la vista aérea de jugada, botón para volver al plato al instante */}
          {isShowMode && inFieldView && !activeGame.isFinished && (
            <div className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 lg:absolute lg:bottom-4">
              <button
                type="button"
                onClick={() => {
                  if (fieldReturnTimerRef.current !== null) {
                    window.clearTimeout(fieldReturnTimerRef.current);
                    fieldReturnTimerRef.current = null;
                  }
                  setInFieldView(false);
                }}
                className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-xl hover:bg-amber-300"
              >
                Siguiente Turno al Plato →
              </button>
            </div>
          )}

          {/* Drawer deslizable: Bottom sheet en móvil (< lg), panel flotante derecho en escritorio (lg+) */}
          {stadiumDrawerOpen && (
            <div
              className="fixed inset-0 z-40 flex items-end bg-slate-950/70 backdrop-blur-xs lg:pointer-events-none lg:static lg:inset-auto lg:block lg:bg-transparent lg:backdrop-blur-none"
              onClick={() => setStadiumDrawerOpen(false)}
            >
              <aside
                aria-label="Panel informativo del partido"
                onClick={(e) => e.stopPropagation()}
                className="pb-safe max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-700 bg-[var(--bg-surface)]/98 p-4 shadow-2xl backdrop-blur-md lg:pointer-events-auto lg:absolute lg:top-3 lg:right-3 lg:max-h-[calc(100dvh-80px)] lg:w-[430px] lg:rounded-2xl lg:border lg:p-3.5"
              >
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-600 lg:hidden" />
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex gap-1 rounded-xl border border-slate-800 bg-[var(--bg-base)] p-0.5">
                    {!isShowMode && (
                      <button
                        type="button"
                        onClick={() => setInfoTab('table')}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold lg:py-1 ${
                          infoTab === 'table' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        Tabla 21
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInfoTab('log')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold lg:py-1 ${
                        infoTab === 'log' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      Crónica ({activeGame.playLog.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setInfoTab('lineup')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold lg:py-1 ${
                        isShowMode ? '' : 'lg:hidden'
                      } ${infoTab === 'lineup' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`}
                    >
                      Lineup
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStadiumDrawerOpen(false)}
                    aria-label="Cerrar panel"
                    className="cursor-pointer rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {infoTab === 'table' && !isShowMode ? (
                  <DiceTablePanel activeKey={activeGame.lastPlay?.outcome.key ?? null} bare />
                ) : infoTab === 'lineup' ? (
                  <LineupSidebar
                    game={activeGame}
                    seasonBatters={activeSeasonGameId ? season?.batterStats : undefined}
                    bare
                  />
                ) : (
                  <PlayByPlayFeed
                    game={activeGame}
                    maxHeightClass="max-h-[55dvh] lg:max-h-[340px]"
                  />
                )}
              </aside>
            </div>
          )}
        </main>
      )}

      {/* Modal Bullpen */}
      {showBullpen && activeGame && (
        <BullpenModal
          game={activeGame}
          side={activeGame.mode === 'ai' ? activeGame.userSide : currentFieldingSide}
          onSelectPitcher={(newId) => {
            const side = activeGame.mode === 'ai' ? activeGame.userSide : currentFieldingSide;
            handleChangePitcher(side, newId);
          }}
          onClose={() => setShowBullpen(false)}
        />
      )}

      {/* Modal de confirmación para salir del partido */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          onClick={() => setShowExitConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[var(--bg-surface)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="exit-confirm-title" className="font-display text-2xl text-amber-300">
              ¿Salir del Partido?
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Puedes pausar el encuentro para continuar después desde el menú, o abandonarlo ahora.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handlePauseToHome}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                <Pause className="h-4 w-4" /> Pausar y Volver al Inicio
              </button>
              <button
                type="button"
                onClick={handleAbandonGame}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-900/50"
              >
                <LogOut className="h-4 w-4" /> Abandonar Partido e Ir al Inicio
              </button>
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="cursor-pointer rounded-xl border border-slate-700 bg-[var(--bg-base)] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-slate-800"
              >
                Seguir Jugando
              </button>
            </div>
          </div>
        </div>
      )}

      {showBoxScore && activeGame && (
        <BoxScoreModal game={activeGame} onClose={() => setShowBoxScore(false)} />
      )}
    </div>
  );
}

export default App;
