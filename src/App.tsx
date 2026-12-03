import {
  ClipboardList,
  Home,
  Layers,
  ListOrdered,
  LogOut,
  Music,
  Pause,
  Shield,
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
import { CardDeckGuidePanel } from './components/CardDeckGuidePanel';
import {
  CardTcgWorkspace,
  type RevealingCardInfo,
  type RevealPhase,
} from './components/CardTableBar';
import { LineupSidebar } from './components/LineupSidebar';
import { MainMenu } from './components/MainMenu';
import { PlayByPlayFeed } from './components/PlayByPlayFeed';
import { SeasonHub } from './components/SeasonHub';
import { ShowFieldingView } from './components/ShowFieldingView';
import { ShowPlayfield } from './components/ShowPlayfield';
import { getTeamById } from './data/leagueTeams';
import {
  aiMaybeArmTactical,
  armTacticalCard,
  drawPlayCard,
  resolveEagleEyeChoice,
  simulateHalfInning,
} from './engine/cardEngine';
import type {
  LiveFieldingOutcome,
  PendingFieldingPlay,
} from './engine/fieldingEngine';
import {
  applyPitchInPlay,
  changePitcher,
  createGame,
  isAiTurn,
} from './engine/gameEngine';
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
  playCardDrawSlideSound,
  playCardFlipSound,
  playJokerSound,
  playOrganCharge,
  playOrganInningChange,
  playOutcomeSound,
  playTacticalArmSound,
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
type InfoTab = 'deck' | 'log' | 'lineup';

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

  const [infoTab, setInfoTab] = useState<InfoTab>('deck');
  const [stadiumDrawerOpen, setStadiumDrawerOpen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showBullpen, setShowBullpen] = useState(false);
  const [inFieldView, setInFieldView] = useState(false);
  const [pendingFielding, setPendingFielding] = useState<PendingFieldingPlay | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => loadMusicEnabled());
  const [vendorsEnabled, setVendorsEnabled] = useState<boolean>(() => loadVendorsEnabled());
  const [aiSpeed, setAiSpeed] = useState<AiSpeed>(() => loadAiSpeed());
  const [autoAi, setAutoAi] = useState<boolean>(false);
  const [isFlipping, setIsFlipping] = useState(false);
  const [revealingCard, setRevealingCard] = useState<RevealingCardInfo | null>(null);
  const [revealPhase, setRevealPhase] = useState<RevealPhase>('idle');
  const [playPulseKey, setPlayPulseKey] = useState(0);
  const [showBoxScore, setShowBoxScore] = useState(false);
  const [vendorShout, setVendorShout] = useState<VendorShoutEvent | null>(null);
  const [cutInEvent, setCutInEvent] = useState<AnimeCutInEvent | null>(null);

  const flipLockRef = useRef(false);
  const revealTimersRef = useRef<number[]>([]);
  const revealSeqRef = useRef(0);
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

  const clearRevealTimers = useCallback(() => {
    for (const id of revealTimersRef.current) {
      window.clearTimeout(id);
    }
    revealTimersRef.current = [];
  }, []);

  const cancelPendingTurn = useCallback(() => {
    clearRevealTimers();
    if (fieldReturnTimerRef.current !== null) {
      window.clearTimeout(fieldReturnTimerRef.current);
      fieldReturnTimerRef.current = null;
    }
    if (cutInTimerRef.current !== null) {
      window.clearTimeout(cutInTimerRef.current);
      cutInTimerRef.current = null;
    }
    flipLockRef.current = false;
    setIsFlipping(false);
    setRevealingCard(null);
    setRevealPhase('idle');
    setInFieldView(false);
    setPendingFielding(null);
    setCutInEvent(null);
  }, [clearRevealTimers]);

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

  const handleCardPlayEffects = useCallback(
    (prev: GameState, nextState: GameState, playEvent: PlayLogEntry) => {
      playOutcomeSound(
        playEvent.effectiveCode,
        soundEnabled,
        musicEnabled,
        nextState.isWalkOff,
      );
      if (
        !nextState.isFinished &&
        (nextState.half !== prev.half || nextState.inning !== prev.inning)
      ) {
        playOrganInningChange(musicEnabled);
      }
    },
    [soundEnabled, musicEnabled],
  );

  useEffect(() => cancelPendingTurn, [cancelPendingTurn]);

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

  const runRevealSequence = useCallback(
    (
      prev: GameState,
      nextState: GameState,
      playEvent: PlayLogEntry,
      isFast: boolean,
    ) => {
      clearRevealTimers();
      flipLockRef.current = true;
      setIsFlipping(true);

      const playedCard = nextState.cardState?.lastCardPlayed ?? {
        instanceId: playEvent.id,
        templateId: playEvent.effectiveCode.toLowerCase(),
        title: playEvent.cardTitle ?? playEvent.outcome.label,
        subtitle: playEvent.description,
        emoji: playEvent.cardEmoji ?? '⚾',
        code: playEvent.effectiveCode,
        category: playEvent.isJoker ? ('joker' as const) : playEvent.outcome.category,
      };

      const key = ++revealSeqRef.current;
      setRevealingCard({
        key,
        card: playedCard,
        effectiveCode: playEvent.effectiveCode,
        title: playEvent.cardTitle ?? playEvent.outcome.label,
        subtitle: playEvent.description,
      });
      setRevealPhase('fly-in');

      const tFlip = isFast ? 95 : 150;
      const tOut = isFast ? 560 : 920;
      const tDone = isFast ? 780 : 1200;

      const id1 = window.setTimeout(() => {
        setRevealPhase('flipped');
        if (playEvent.isJoker) {
          playJokerSound(soundEnabled);
        } else {
          playCardFlipSound(soundEnabled);
        }
      }, tFlip);

      const id2 = window.setTimeout(() => {
        setRevealPhase('fly-out');
        setActiveGame(nextState);
        setPlayPulseKey((k) => k + 1);
        handleCardPlayEffects(prev, nextState, playEvent);
      }, tOut);

      const id3 = window.setTimeout(() => {
        setRevealPhase('idle');
        setRevealingCard(null);
        setIsFlipping(false);
        flipLockRef.current = false;
        revealTimersRef.current = [];
      }, tDone);

      revealTimersRef.current = [id1, id2, id3];
    },
    [clearRevealTimers, soundEnabled, handleCardPlayEffects],
  );

  const executeDrawCard = useCallback(() => {
    const current = activeGameRef.current;
    if (
      !current ||
      current.isFinished ||
      flipLockRef.current ||
      current.gameplayStyle === 'show' ||
      current.cardState?.eagleEyeChoices
    ) {
      return;
    }

    playCardDrawSlideSound(soundEnabled);
    const prepped = isAiTurn(current) ? aiMaybeArmTactical(current) : current;
    const { nextState, playEvent, awaitingEagleEye } = drawPlayCard(prepped);

    if (awaitingEagleEye || !playEvent) {
      setActiveGame(nextState);
      return;
    }

    runRevealSequence(
      current,
      nextState,
      playEvent,
      isAiTurn(current) && aiSpeed === 'fast',
    );
  }, [aiSpeed, soundEnabled, runRevealSequence]);

  // Auto-IA opcional en Modo Cartas
  useEffect(() => {
    if (screen !== 'playing' || !activeGame || activeGame.isFinished) return;
    if (activeGame.gameplayStyle === 'show') return;
    if (!autoAi || !isAiTurn(activeGame) || isFlipping) return;
    if (activeGame.cardState?.eagleEyeChoices) return;

    const hadCelebration = Boolean(
      activeGame.lastPlay &&
        (activeGame.lastPlay.effectiveCode === 'HR' ||
          activeGame.lastPlay.isJoker ||
          activeGame.lastPlay.runsScored > 0),
    );
    const pauseMs = aiSpeed === 'fast' ? 650 : hadCelebration ? 1850 : 1250;
    const timer = window.setTimeout(() => {
      executeDrawCard();
    }, pauseMs);

    return () => window.clearTimeout(timer);
  }, [screen, activeGame, autoAi, isFlipping, aiSpeed, executeDrawCard]);

  // Teclado global (Escape para modales, Espacio para sacar carta / lanzar a IA)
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
      if (activeGame.isFinished || showBoxScore || showBullpen || showExitConfirm) return;
      if (activeGame.cardState?.eagleEyeChoices) return;
      if (e.code === 'Space' && !(isAiTurn(activeGame) && autoAi)) {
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
        executeDrawCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    activeGame,
    autoAi,
    showBoxScore,
    showBullpen,
    showExitConfirm,
    stadiumDrawerOpen,
    executeDrawCard,
  ]);

  const handleArmTactical = useCallback(
    (side: 'away' | 'home', instanceId: string) => {
      const prev = activeGameRef.current;
      if (!prev || prev.isFinished || flipLockRef.current) return;
      try {
        const { nextState, playEvent } = armTacticalCard(prev, side, instanceId);
        playTacticalArmSound(soundEnabled);
        setActiveGame(nextState);
        if (playEvent) {
          setPlayPulseKey((k) => k + 1);
          handleCardPlayEffects(prev, nextState, playEvent);
        }
      } catch {
        // Ignorar doble clic o jugada inválida
      }
    },
    [soundEnabled, handleCardPlayEffects],
  );

  const handleResolveEagleEye = useCallback(
    (chosenIndex: 0 | 1) => {
      const prev = activeGameRef.current;
      if (!prev || prev.isFinished || !prev.cardState?.eagleEyeChoices) return;
      playCardDrawSlideSound(soundEnabled);
      const { nextState, playEvent } = resolveEagleEyeChoice(prev, chosenIndex);
      if (playEvent) {
        runRevealSequence(prev, nextState, playEvent, false);
      } else {
        setActiveGame(nextState);
      }
    },
    [soundEnabled, runRevealSequence],
  );

  const handleSimulateHalfInning = () => {
    const prev = activeGameRef.current;
    if (!prev || prev.isFinished || flipLockRef.current || isFlipping) return;
    cancelPendingTurn();
    const next = simulateHalfInning(prev);
    setActiveGame(next);
    setPlayPulseKey((k) => k + 1);
    if (next.isWalkOff) {
      playOrganCharge(musicEnabled);
    } else if (!next.isFinished && (next.half !== prev.half || next.inning !== prev.inning)) {
      playOrganInningChange(musicEnabled);
    }
  };

  const handleChangePitcher = (side: 'away' | 'home', newPitcherId: string) => {
    const prev = activeGameRef.current;
    if (!prev || prev.isFinished || flipLockRef.current) return;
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
    cancelPendingTurn();
    const game = createGame(getTeamById(config.awayTeamId), getTeamById(config.homeTeamId), {
      mode: config.mode,
      gameplayStyle: config.gameplayStyle,
      userSide: config.userSide,
      totalInnings: config.totalInnings,
      pitcherIndices: config.pitcherIndices,
      seasonGameId: null,
    });
    setActiveGame(game);
    setInfoTab(config.gameplayStyle === 'show' ? 'log' : 'deck');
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
    cancelPendingTurn();
    const game = createGame(getTeamById(activeGame.away.teamId), getTeamById(activeGame.home.teamId), {
      mode: activeGame.mode,
      gameplayStyle: activeGame.gameplayStyle ?? 'cards',
      userSide: activeGame.userSide,
      totalInnings: activeGame.totalInnings,
      seasonGameId: null,
    });
    setActiveGame(game);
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
    cancelPendingTurn();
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
    cancelPendingTurn();
    const pIdx = getPitcherRotationIndex(scheduled.round);
    const userSide = scheduled.homeTeamId === season.userTeamId ? 'home' : 'away';
    const style = season.gameplayStyle ?? 'cards';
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
    setInfoTab(style === 'show' ? 'log' : 'deck');
    setPlayPulseKey(0);
    setStadiumDrawerOpen(false);
    setShowExitConfirm(false);
    setScreen('playing');
    if (musicEnabled) {
      triggerOrganRiff(true, soundEnabled);
    }
  };

  const handleFinishAndReturnToSeason = () => {
    cancelPendingTurn();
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
          cancelPendingTurn();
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
    cancelPendingTurn();
    setShowExitConfirm(false);
    setScreen('menu');
  };

  const handleAbandonGame = () => {
    cancelPendingTurn();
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
              BÉISBOL DE <span className="text-amber-400">BARRIO</span>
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
                  className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-surface)] px-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 sm:flex sm:h-9 sm:px-3"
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
                    setInfoTab((cur) => (isShowMode && cur === 'deck' ? 'log' : cur));
                    setStadiumDrawerOpen((v) => !v);
                  }}
                  aria-label={
                    isShowMode
                      ? `Crónica (${activeGame.playLog.length})`
                      : 'Mazo y Crónica'
                  }
                  title={isShowMode ? 'Crónica y Lineup' : 'Mazo y Crónica'}
                  className={`flex h-8 cursor-pointer items-center gap-1 rounded-xl border px-2 text-xs font-bold transition sm:h-9 sm:gap-1.5 sm:px-3 ${
                    stadiumDrawerOpen
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-slate-700 bg-[var(--bg-surface)] text-amber-200 hover:bg-slate-800'
                  }`}
                >
                  <Layers className="h-4 w-4 shrink-0" />
                  <span className="font-mono-stats text-[10px] sm:hidden">
                    {activeGame.playLog.length}
                  </span>
                  <span className="hidden sm:inline">
                    {isShowMode
                      ? `Crónica (${activeGame.playLog.length})`
                      : 'Mazo y Crónica'}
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
          activeGameStyle={activeGame?.gameplayStyle}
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
            cancelPendingTurn();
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
            cancelPendingTurn();
            setSeason(null);
            setActiveGame(null);
            setScreen('menu');
          }}
          onBackToMenu={() => setScreen('menu')}
        />
      )}

      {/* PANTALLA DE JUEGO: MLB THE SHOW O MODO CARTAS */}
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
            <CardTcgWorkspace
              game={activeGame}
              playPulseKey={playPulseKey}
              vendorShout={vendorShout}
              isFlipping={isFlipping}
              revealingCard={revealingCard}
              revealPhase={revealPhase}
              aiSpeed={aiSpeed}
              autoAi={autoAi}
              onToggleAutoAi={() => setAutoAi((v) => !v)}
              onChangeAiSpeed={setAiSpeed}
              onDrawCard={executeDrawCard}
              onArmTactical={handleArmTactical}
              onResolveEagleEye={handleResolveEagleEye}
              onSimulateHalfInning={handleSimulateHalfInning}
              onOpenBullpen={() => setShowBullpen(true)}
              onOpenBoxScore={() => setShowBoxScore(true)}
              onBackToMenu={
                activeSeasonGameId ? handleFinishAndReturnToSeason : handleAbandonGame
              }
              onRematch={!activeSeasonGameId ? handleRematch : undefined}
              isSeasonGame={Boolean(activeSeasonGameId)}
              seasonBatters={activeSeasonGameId ? season?.batterStats : undefined}
              seasonPitchers={activeSeasonGameId ? season?.pitcherStats : undefined}
            />
          )}

          {isShowMode && <AnimeCutIn event={cutInEvent} />}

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
                className="pb-safe max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-700 bg-[var(--bg-surface)]/98 p-4 shadow-2xl backdrop-blur-md lg:pointer-events-auto lg:absolute lg:top-3 lg:right-3 lg:max-h-[calc(100dvh-80px)] lg:w-[440px] lg:rounded-2xl lg:border lg:p-3.5"
              >
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-600 lg:hidden" />
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex gap-1 rounded-xl border border-slate-800 bg-[var(--bg-base)] p-0.5">
                    {!isShowMode && (
                      <button
                        type="button"
                        onClick={() => setInfoTab('deck')}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold lg:py-1 ${
                          infoTab === 'deck' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        Mazo 56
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
                        infoTab === 'lineup' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                      }`}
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
                {infoTab === 'deck' && !isShowMode ? (
                  <CardDeckGuidePanel cardState={activeGame.cardState} bare />
                ) : infoTab === 'lineup' ? (
                  <LineupSidebar
                    game={activeGame}
                    seasonBatters={activeSeasonGameId ? season?.batterStats : undefined}
                    bare
                  />
                ) : (
                  <PlayByPlayFeed
                    game={activeGame}
                    maxHeightClass="max-h-[55dvh] lg:max-h-[360px]"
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
