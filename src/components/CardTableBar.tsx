import {
  ArrowRightLeft,
  FastForward,
  Home,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getTeamById } from '../data/leagueTeams';
import {
  canPlayTacticalCard,
  getRemainingCardCounts,
  getStealSuccessChance,
} from '../engine/cardEngine';
import {
  formatBattingAvg,
  formatInningsPitched,
  getAvailableRelievers,
  getCurrentBatter,
  getGameMvp,
  isAiTurn,
} from '../engine/gameEngine';
import { useViewportMode } from '../hooks/useViewportMode';
import type {
  AiSpeed,
  BatterStats,
  GameState,
  OutcomeCode,
  PitcherStats,
  PlayCard,
} from '../types/baseball';
import type { VendorShoutEvent } from '../utils/sound';
import { BaseballBoard } from './BaseballBoard';

export type RevealPhase = 'idle' | 'fly-in' | 'flipped' | 'fly-out';

export interface RevealingCardInfo {
  key: number;
  card: PlayCard;
  effectiveCode: OutcomeCode;
  title: string;
  subtitle: string;
}

interface CardTcgWorkspaceProps {
  game: GameState;
  playPulseKey: number;
  vendorShout?: VendorShoutEvent | null;
  isFlipping: boolean;
  revealingCard: RevealingCardInfo | null;
  revealPhase: RevealPhase;
  aiSpeed: AiSpeed;
  autoAi: boolean;
  onToggleAutoAi: () => void;
  onChangeAiSpeed: (speed: AiSpeed) => void;
  onDrawCard: () => void;
  onArmTactical: (side: 'away' | 'home', instanceId: string) => void;
  onResolveEagleEye: (chosenIndex: 0 | 1) => void;
  onSimulateHalfInning: () => void;
  onOpenBullpen: () => void;
  onOpenBoxScore: () => void;
  onBackToMenu?: () => void;
  onRematch?: () => void;
  isSeasonGame?: boolean;
  seasonBatters?: Record<string, BatterStats>;
  seasonPitchers?: Record<string, PitcherStats>;
}

function getRevealRarityClass(card: PlayCard, effectiveCode: OutcomeCode): string {
  if (card.category === 'joker') return 'tcg-rarity-joker';
  if (effectiveCode === 'HR' || effectiveCode === '3B') return 'tcg-rarity-gold';
  if (
    effectiveCode === '1B' ||
    effectiveCode === '2B' ||
    effectiveCode === 'BB' ||
    effectiveCode === 'ERR' ||
    effectiveCode === 'HBP' ||
    effectiveCode === 'WP'
  ) {
    return 'tcg-rarity-emerald';
  }
  return 'tcg-rarity-out';
}

function getRevealTypeTag(card: PlayCard, effectiveCode: OutcomeCode): string {
  if (card.category === 'joker') return 'JOKER';
  if (effectiveCode === 'HR' || effectiveCode === '3B' || effectiveCode === '2B' || effectiveCode === '1B') {
    return 'HIT';
  }
  if (effectiveCode === 'BB' || effectiveCode === 'HBP' || effectiveCode === 'ERR' || effectiveCode === 'WP') {
    return effectiveCode;
  }
  return 'OUT';
}

export function CardTcgWorkspace({
  game,
  playPulseKey,
  vendorShout,
  isFlipping,
  revealingCard,
  revealPhase,
  aiSpeed,
  autoAi,
  onToggleAutoAi,
  onChangeAiSpeed,
  onDrawCard,
  onArmTactical,
  onResolveEagleEye,
  onSimulateHalfInning,
  onOpenBullpen,
  onOpenBoxScore,
  onBackToMenu,
  onRematch,
  isSeasonGame = false,
  seasonBatters,
  seasonPitchers,
}: CardTcgWorkspaceProps) {
  const viewport = useViewportMode();
  const battingSide: 'away' | 'home' = game.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = game.half === 'top' ? 'home' : 'away';

  const [hotseatHandSide, setHotseatHandSide] = useState<'offense' | 'defense'>('offense');
  const [inspectedIdx, setInspectedIdx] = useState<number>(-1);
  const [deckDrag, setDeckDrag] = useState<{ x: number; y: number } | null>(null);
  const [tacticDrag, setTacticDrag] = useState<{
    idx: number;
    dx: number;
    dy: number;
    side: 'offense' | 'defense';
  } | null>(null);
  const [flyingTacticKey, setFlyingTacticKey] = useState<number>(0);

  const deckDragStartRef = useRef<{ x: number; y: number; pointerId: number; moved: boolean } | null>(
    null,
  );
  const deckDragFiredRef = useRef(false);
  const tacticDragRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    pointerId: number;
    moved: boolean;
  } | null>(null);

  const cs = game.cardState;
  const aiActive = isAiTurn(game);
  const battingTeam = getTeamById(game[battingSide].teamId);
  const fieldingTeam = getTeamById(game[fieldingSide].teamId);
  const fieldingSlice = game[fieldingSide];
  const currentBatter = getCurrentBatter(game);
  const onDeckBatter =
    battingTeam.lineup[(game[battingSide].batterIndex + 1) % battingTeam.lineup.length];
  const currentPitcher =
    fieldingTeam.pitchers.find((p) => p.id === fieldingSlice.pitcherId) ?? fieldingTeam.pitchers[0];
  const availableRelievers = getAvailableRelievers(game, fieldingSide);
  const canUserRelieve =
    availableRelievers.length > 0 &&
    !isFlipping &&
    (game.mode === 'hotseat' || fieldingSide === game.userSide);

  const stamina = Math.round(game.pitcherStamina?.[fieldingSide] ?? 100);
  const isTired = stamina < 30;
  const isWarnStamina = stamina >= 30 && stamina < 60;

  const bGame = game.batterStats[currentBatter.id];
  const bSeason = seasonBatters?.[currentBatter.id];
  const bAb = (bSeason?.ab ?? 0) + (bGame?.ab ?? 0);
  const bH = (bSeason?.h ?? 0) + (bGame?.h ?? 0);
  const bHr = (bSeason?.hr ?? 0) + (bGame?.hr ?? 0);

  const pGame = game.pitcherStats[currentPitcher.id];
  const pSeason = seasonPitchers?.[currentPitcher.id];
  const pOuts = (pSeason?.outsRecorded ?? 0) + (pGame?.outsRecorded ?? 0);
  const pSo = (pSeason?.so ?? 0) + (pGame?.so ?? 0);

  const deckCounts = cs ? getRemainingCardCounts(cs) : null;
  const totalInDeck = deckCounts?.total ?? 56;

  const activeHandSide: 'away' | 'home' =
    game.mode === 'ai'
      ? game.userSide
      : hotseatHandSide === 'offense'
        ? battingSide
        : fieldingSide;
  const activeHand = cs?.hands[activeHandSide] ?? [];
  const stealChance = getStealSuccessChance(game);

  const prevHandCountRef = useRef<number>(activeHand.length);
  useEffect(() => {
    if (activeHand.length > prevHandCountRef.current) {
      setFlyingTacticKey((k) => k + 1);
    }
    prevHandCountRef.current = activeHand.length;
  }, [activeHand.length]);

  useEffect(() => {
    setInspectedIdx(-1);
  }, [game.half, game.inning, game.playSeq]);

  const canInteractWithDeck =
    !game.isFinished && !isFlipping && !cs?.eagleEyeChoices && !(aiActive && autoAi);

  const handleDeckPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canInteractWithDeck || e.button > 0) return;
    deckDragFiredRef.current = false;
    deckDragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if unsupported
    }
  };

  const handleDeckPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = deckDragStartRef.current;
    if (!start || start.pointerId !== e.pointerId || deckDragFiredRef.current) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 6) start.moved = true;
    const clampedX = Math.max(-135, Math.min(18, dx));
    const clampedY = Math.max(-45, Math.min(35, dy));
    setDeckDrag({ x: clampedX, y: clampedY });

    if (dx < -38) {
      deckDragFiredRef.current = true;
      deckDragStartRef.current = null;
      setDeckDrag(null);
      onDrawCard();
    }
  };

  const handleDeckPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = deckDragStartRef.current;
    if (start && start.pointerId === e.pointerId) {
      deckDragStartRef.current = null;
    }
    setDeckDrag(null);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const handleDeckClick = () => {
    if (deckDragFiredRef.current) {
      deckDragFiredRef.current = false;
      return;
    }
    if (!canInteractWithDeck) return;
    onDrawCard();
  };

  const currentPhase: 'DEF' | 'ATQ' =
    game.mode === 'ai'
      ? battingSide === game.userSide
        ? 'ATQ'
        : 'DEF'
      : hotseatHandSide === 'offense'
        ? 'ATQ'
        : 'DEF';

  const armedSecret = cs?.armedDefense ?? cs?.armedOffense ?? null;
  const winnerTeam = game.winnerSide
    ? getTeamById(game.winnerSide === 'away' ? game.away.teamId : game.home.teamId)
    : null;
  const mvp = game.isFinished ? getGameMvp(game) : null;

  const spread =
    viewport.width >= 640
      ? Math.min(122, 340 / Math.max(activeHand.length, 1))
      : activeHand.length > 1
        ? Math.min(100, Math.max(78, (viewport.width - 120) / (activeHand.length - 1)))
        : 0;
  const midIdx = (activeHand.length - 1) / 2;

  const renderMatchupPills = (compact: boolean) => (
    <div className={compact ? 'flex min-w-0 flex-1 flex-col justify-center gap-1' : 'flex flex-col gap-1.5'}>
      <div
        className={`rounded-xl border border-slate-400/25 bg-[#091021]/92 shadow-lg backdrop-blur-md ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] font-extrabold tracking-wider text-amber-400 uppercase">
            {aiActive ? `Al Bat IA (${battingTeam.shortName})` : `Al Bat (${battingTeam.shortName})`}
          </span>
          <span className="truncate text-[9.5px] font-semibold text-slate-300">
            Sig: {onDeckBatter.name.split(' ').slice(-1)[0]}
          </span>
        </div>
        <div className={`truncate font-extrabold text-white ${compact ? 'text-[11px]' : 'text-xs'}`}>
          #{currentBatter.number} {currentBatter.name}{' '}
          <span className="font-semibold text-slate-300">({currentBatter.position})</span>
        </div>
        <div className="font-mono-stats mt-0.5 text-[9.5px] font-semibold text-slate-300">
          AVG {formatBattingAvg(bAb, bH)} · {bHr} HR · POD {currentBatter.ratings?.power ?? 70}
        </div>
      </div>

      <div
        className={`rounded-xl border border-slate-400/25 bg-[#091021]/92 shadow-lg backdrop-blur-md ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-extrabold tracking-wider text-cyan-400 uppercase">
                Lanza ({fieldingTeam.shortName})
              </span>
              {compact && (
                <span className="truncate text-[11px] font-extrabold text-white">
                  #{currentPitcher.number} {currentPitcher.name}
                </span>
              )}
            </div>
            {!compact && (
              <div className="truncate text-xs font-extrabold text-white">
                #{currentPitcher.number} {currentPitcher.name}
              </div>
            )}
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-10 overflow-hidden rounded-full bg-white/15 sm:w-11">
                <span
                  className={`block h-full transition-all ${
                    isTired
                      ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                      : isWarnStamina
                        ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                        : 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                  }`}
                  style={{ width: `${stamina}%` }}
                />
              </span>
              <span
                className={`font-mono-stats truncate text-[9.5px] font-bold ${
                  isTired ? 'text-rose-300' : 'text-slate-300'
                }`}
              >
                {isTired ? `¡Cansado ${stamina}%!` : `${stamina}%`} · {formatInningsPitched(pOuts)}{' '}
                IP · {pSo} K
              </span>
            </div>
          </div>
          {canUserRelieve && (
            <button
              type="button"
              onClick={onOpenBullpen}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-400/15 px-2 py-1 text-[10px] font-extrabold text-cyan-200 transition hover:bg-cyan-400/25 active:scale-95"
            >
              <ArrowRightLeft className="h-3 w-3" />
              Relevar
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderDeckDock = (compact: boolean) =>
    !game.isFinished ? (
      <aside
        className={`flex flex-col items-center ${
          compact ? 'w-[86px] shrink-0 justify-center gap-1' : 'w-[104px] gap-1.5'
        }`}
      >
        {!compact && (
          <div className="animate-tcg-pulse-hint pointer-events-none text-center text-[9px] font-extrabold tracking-wider text-amber-300 uppercase drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            ◀ Desliza o toca
          </div>
        )}

        <div
          className={`tcg-perspective relative ${
            compact ? 'h-[76px] w-[74px]' : 'h-[126px] w-[90px]'
          }`}
        >
          {totalInDeck > 35 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl border border-amber-400/35 bg-gradient-to-br from-slate-800 to-slate-950"
              style={{ transform: compact ? 'translate(4px, 4px)' : 'translate(5px, 6px)' }}
            />
          )}
          {totalInDeck > 18 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl border border-amber-400/35 bg-gradient-to-br from-slate-800 to-slate-950"
              style={{ transform: compact ? 'translate(2.5px, 2.5px)' : 'translate(3px, 4px)' }}
            />
          )}
          {totalInDeck > 5 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl border border-amber-400/35 bg-gradient-to-br from-slate-800 to-slate-950"
              style={{ transform: 'translate(1.5px, 1.5px)' }}
            />
          )}

          <button
            type="button"
            disabled={!canInteractWithDeck}
            onPointerDown={handleDeckPointerDown}
            onPointerMove={handleDeckPointerMove}
            onPointerUp={handleDeckPointerEnd}
            onPointerCancel={handleDeckPointerEnd}
            onClick={handleDeckClick}
            aria-label={aiActive ? 'Tomar carta y lanzar a la IA' : 'Tomar carta del mazo'}
            title="Arrastra a la izquierda o toca para robar/lanzar (Espacio)"
            style={
              deckDrag
                ? {
                    transform: `translate(${deckDrag.x}px, ${deckDrag.y}px) rotate(${(
                      deckDrag.x * 0.12
                    ).toFixed(1)}deg) scale(1.04)`,
                    transition: 'none',
                  }
                : undefined
            }
            className={`group tcg-deck-shine relative flex h-full w-full touch-none flex-col items-center justify-between overflow-hidden rounded-xl border-2 border-amber-400 bg-gradient-to-br from-[#1b2a4a] via-[#0d162c] to-[#172542] transition-transform duration-200 ${
              compact ? 'p-1' : 'p-1.5'
            } ${
              canInteractWithDeck
                ? 'animate-tcg-deck-glow cursor-grab hover:-translate-y-1 hover:-rotate-2 active:cursor-grabbing'
                : 'cursor-wait opacity-75'
            }`}
          >
            <span
              className={`font-display rounded-full border border-amber-400/50 bg-[#060c1a]/85 px-1.5 font-black text-amber-300 ${
                compact ? 'text-[10px]' : 'px-2 text-xs'
              }`}
            >
              {totalInDeck}
            </span>

            <div
              className={`flex rotate-45 items-center justify-center rounded-lg border border-amber-400/70 bg-amber-400/15 shadow-inner ${
                compact ? 'h-6 w-6' : 'h-11 w-11'
              }`}
            >
              <span
                className={`-rotate-45 leading-none ${compact ? 'text-xs' : 'text-xl'}`}
                aria-hidden="true"
              >
                ⚾
              </span>
            </div>

            <span
              className={`font-display w-full rounded-md bg-gradient-to-r from-amber-500 to-amber-400 text-center font-black tracking-wider text-slate-950 uppercase ${
                compact ? 'py-0.5 text-[10px] leading-none' : 'py-0.5 text-xs'
              }`}
            >
              {aiActive && autoAi
                ? 'AUTO IA'
                : isFlipping
                  ? 'ROBANDO'
                  : aiActive
                    ? 'LANZAR'
                    : 'BATEAR'}
            </span>
          </button>
        </div>

        {game.mode === 'ai' && (
          <div className="flex w-full gap-1">
            <button
              type="button"
              onClick={onToggleAutoAi}
              className={`h-6 flex-1 cursor-pointer rounded-md border text-[10px] font-extrabold transition active:scale-95 ${
                autoAi
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-400/30 bg-[#0a1224]/90 text-slate-200 hover:text-white'
              }`}
            >
              Auto
            </button>
            {autoAi ? (
              <button
                type="button"
                onClick={() => onChangeAiSpeed(aiSpeed === 'normal' ? 'fast' : 'normal')}
                title="Cambiar ritmo Auto-IA"
                className="flex h-6 flex-1 cursor-pointer items-center justify-center gap-0.5 rounded-md border border-amber-400/40 bg-[#0a1224]/90 text-[10px] font-extrabold text-amber-300"
              >
                {aiSpeed === 'fast' ? (
                  <>
                    <FastForward className="h-3 w-3" /> 2x
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" /> 1x
                  </>
                )}
              </button>
            ) : (
              aiActive && (
                <button
                  type="button"
                  onClick={onSimulateHalfInning}
                  disabled={isFlipping}
                  title="Simular media entrada"
                  className="h-6 flex-1 cursor-pointer rounded-md border border-slate-400/30 bg-[#0a1224]/90 text-[10px] font-extrabold text-slate-200 hover:text-white disabled:opacity-50"
                >
                  Sim ⏭
                </button>
              )
            )}
          </div>
        )}
      </aside>
    ) : null;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--bg-base)]">
      {/* ZONA CENTRAL: ESTADIO + SECRETO + (EN ESCRITORIO: DUELO Y MAZO FLOTANTES) + REVELACIÓN 3D */}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <BaseballBoard
          game={game}
          playPulseKey={playPulseKey}
          vendorShout={vendorShout}
          cartoonMode
          onOpenBoxScore={onOpenBoxScore}
          onBoardPointerDown={() => {
            if (inspectedIdx !== -1) setInspectedIdx(-1);
          }}
        />

        {/* Sello de Carta Táctica Armada estilo Secreto de Hearthstone */}
        {armedSecret && (
          <div
            className={`animate-tcg-float-secret pointer-events-none absolute top-[94px] left-1/2 z-20 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold backdrop-blur-md lg:top-[116px] ${
              armedSecret.side === 'defense'
                ? 'border-cyan-400 bg-cyan-950/90 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                : 'border-amber-400 bg-amber-950/90 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
            }`}
          >
            <span aria-hidden="true">{armedSecret.emoji}</span>
            <span>{armedSecret.shortTitle} activo</span>
          </div>
        )}

        {/* Aura de zona de drop al arrastrar carta táctica hacia el campo */}
        {tacticDrag && tacticDrag.dy < -18 && (
          <div
            className={`pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-3xl border-2 border-dashed lg:inset-6 lg:right-36 lg:bottom-28 ${
              tacticDrag.side === 'offense'
                ? 'border-amber-400/85 bg-amber-400/10'
                : 'border-cyan-400/85 bg-cyan-400/10'
            }`}
          >
            <span className="rounded-full border border-white/25 bg-slate-950/90 px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-white shadow-xl">
              Suelta aquí para activar
            </span>
          </div>
        )}

        {/* Píldoras compactas de duelo (solo flotantes en escritorio lg+) */}
        <div className="pointer-events-auto absolute bottom-4 left-4 z-20 hidden w-[330px] lg:block">
          {renderMatchupPills(false)}
        </div>

        {/* Mazo físico apilado en el costado derecho (solo flotante en escritorio lg+) */}
        <div className="absolute right-5 bottom-4 z-20 hidden lg:block">{renderDeckDock(false)}</div>

        {/* Carta brillante volando al abanico cuando ganas +1 táctica */}
        {flyingTacticKey > 0 && (
          <div
            key={`fly-tac-${flyingTacticKey}`}
            aria-hidden="true"
            className="animate-tcg-fly-to-hand pointer-events-none absolute right-8 bottom-36 z-40 flex h-20 w-14 items-center justify-center rounded-xl border-2 border-white bg-gradient-to-br from-amber-500 to-fuchsia-500 text-2xl shadow-[0_0_22px_rgba(217,70,239,0.8)]"
          >
            ✨
          </div>
        )}

        {/* Overlay central de revelación de carta 3D */}
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          {revealingCard && revealPhase !== 'idle' && (
            <div
              key={`reveal-${revealingCard.key}`}
              className={`tcg-flip-wrap h-[236px] w-[174px] sm:h-[272px] sm:w-[200px] ${
                revealPhase === 'fly-in'
                  ? 'fly-in'
                  : revealPhase === 'flipped'
                    ? 'fly-in flipped'
                    : 'fly-in flipped fly-out'
              }`}
            >
              <div className="tcg-flip-inner">
                <div className="tcg-flip-face flex items-center justify-center border-[3px] border-amber-400 bg-gradient-to-br from-[#1b2a4a] to-[#0b1326] text-5xl shadow-2xl">
                  ⚾
                </div>
                <div
                  className={`tcg-flip-face tcg-flip-front flex flex-col justify-between border-[3px] p-3.5 ${getRevealRarityClass(
                    revealingCard.card,
                    revealingCard.effectiveCode,
                  )}`}
                >
                  <div className="flex items-center justify-between text-[11px] font-black tracking-wider text-white uppercase">
                    <span>{getRevealTypeTag(revealingCard.card, revealingCard.effectiveCode)}</span>
                    <span className="rounded-full border border-white/25 bg-black/45 px-2 py-0.5">
                      {revealingCard.effectiveCode}
                    </span>
                  </div>
                  <div className="text-center text-5xl drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)] sm:text-6xl">
                    {revealingCard.card.emoji}
                  </div>
                  <div className="font-display text-center text-2xl leading-none font-black tracking-wide text-white uppercase sm:text-3xl">
                    {revealingCard.title}
                  </div>
                  <div className="line-clamp-3 rounded-xl bg-black/40 p-2 text-center text-[11px] leading-snug text-slate-100">
                    {revealingCard.subtitle}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BANDA DEDICADA EN MÓVIL/PORTRAIT (< lg): DUELO + MAZO DEBAJO DEL ESTADIO (CERO SOLAPAMIENTO) */}
      <div className="z-20 flex shrink-0 items-stretch gap-2 border-t border-slate-800/90 bg-[#081122] px-2 py-1.5 lg:hidden">
        {renderMatchupPills(true)}
        {renderDeckDock(true)}
      </div>

      {/* ZONA INFERIOR: MANO TÁCTICA EN ABANICO (o Barra de Fin de Juego) */}
      {game.isFinished ? (
        <footer className="pb-safe z-20 shrink-0 border-t border-amber-400/35 bg-[var(--bg-surface)]/95 px-3 py-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2.5 sm:flex-row">
            <div className="flex items-center gap-3 text-center sm:text-left">
              <Trophy className="h-8 w-8 shrink-0 text-amber-300" />
              <div>
                <div className="text-[11px] font-extrabold tracking-widest text-amber-300 uppercase">
                  {game.isWalkOff ? '¡Victoria Walk-Off!' : 'Partido Finalizado'}
                </div>
                <div className="font-display text-2xl leading-none text-white">
                  Gana {winnerTeam?.name} ({game.away.runs} – {game.home.runs})
                </div>
                {mvp && (
                  <div className="font-mono-stats mt-0.5 text-[11px] text-slate-300">
                    MVP: <strong className="text-amber-200">{mvp.playerName}</strong> ({mvp.summary})
                  </div>
                )}
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              <button
                type="button"
                onClick={onOpenBoxScore}
                className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                Ver Box Score
              </button>
              {onRematch && !isSeasonGame && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex cursor-pointer items-center gap-1 rounded-xl border border-slate-700 bg-[var(--bg-elevated)] px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Revancha
                </button>
              )}
              {onBackToMenu && (
                <button
                  type="button"
                  onClick={onBackToMenu}
                  className={`flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                    isSeasonGame
                      ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                      : 'border border-slate-700 bg-[var(--bg-elevated)] text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {isSeasonGame ? (
                    <>
                      <Trophy className="h-3.5 w-3.5" /> Guardar Temporada
                    </>
                  ) : (
                    <>
                      <Home className="h-3.5 w-3.5" /> Inicio
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </footer>
      ) : (
        <footer className="pb-safe relative z-25 flex shrink-0 flex-col items-center border-t border-white/10 bg-gradient-to-b from-[#080f1e]/95 via-[#050a16] to-[#050a16] px-2.5 pt-1.5">
          <div className="mb-1 flex w-full max-w-3xl shrink-0 items-center justify-between gap-2 text-[10px] font-extrabold tracking-wider text-slate-200">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate">
                TU MANO TÁCTICA ({getTeamById(game[activeHandSide].teamId).shortName})
              </span>
              {game.mode === 'hotseat' && (
                <div className="flex shrink-0 gap-0.5 rounded-md border border-slate-700 bg-slate-900 p-0.5 text-[9px]">
                  <button
                    type="button"
                    onClick={() => setHotseatHandSide('offense')}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-bold ${
                      hotseatHandSide === 'offense'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300'
                    }`}
                  >
                    Bat ({battingTeam.shortName})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHotseatHandSide('defense')}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-bold ${
                      hotseatHandSide === 'defense'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-300'
                    }`}
                  >
                    Def ({fieldingTeam.shortName})
                  </button>
                </div>
              )}
            </div>
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${
                currentPhase === 'DEF'
                  ? 'border-cyan-400/45 bg-cyan-400/15 text-cyan-200'
                  : 'border-amber-400/45 bg-amber-400/15 text-amber-200'
              }`}
            >
              {currentPhase === 'DEF' ? 'FASE DEFENSIVA (DEF)' : 'FASE OFENSIVA (ATQ)'}
            </span>
          </div>

          <div className="relative flex h-[112px] w-full items-end justify-center sm:h-[130px] lg:h-[144px]">
            {activeHand.length === 0 ? (
              <div className="mb-8 text-center text-xs text-slate-300">
                Sin cartas en mano (robas +1 táctica al cambiar de media entrada)
              </div>
            ) : (
              activeHand.map((card, i) => {
                const offset = i - midIdx;
                const angle = offset * (viewport.width < 640 ? 4 : 6);
                const tx = offset * spread;
                const ty = Math.abs(offset) * (viewport.width < 640 ? 4 : 6);
                const playable =
                  !isFlipping &&
                  !(aiActive && autoAi) &&
                  canPlayTacticalCard(game, activeHandSide, card);
                const isInspected = inspectedIdx === i;
                const isDraggingThis = tacticDrag?.idx === i;
                const isDefense = card.side === 'defense';

                const baseTransform = `translate(${tx}px, ${playable ? ty - 1 : ty + 3}px) rotate(${angle}deg)`;
                const activeTransform = isDraggingThis
                  ? `translate(${tx + tacticDrag.dx}px, ${ty + tacticDrag.dy - 36}px) scale(1.08) rotate(${(
                      tacticDrag.dx * 0.06
                    ).toFixed(1)}deg)`
                  : isInspected
                    ? `translate(${tx}px, -42px) scale(1.16) rotate(0deg)`
                    : baseTransform;

                return (
                  <div
                    key={card.instanceId}
                    role="button"
                    tabIndex={0}
                    onPointerDown={(e) => {
                      if (e.button > 0) return;
                      if ((e.target as HTMLElement).closest('button')) return;
                      tacticDragRef.current = {
                        idx: i,
                        startX: e.clientX,
                        startY: e.clientY,
                        pointerId: e.pointerId,
                        moved: false,
                      };
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore
                      }
                    }}
                    onPointerMove={(e) => {
                      const d = tacticDragRef.current;
                      if (!d || d.idx !== i || d.pointerId !== e.pointerId || !playable) return;
                      const dx = e.clientX - d.startX;
                      const dy = e.clientY - d.startY;
                      if (Math.abs(dy) > 12 || Math.abs(dx) > 12) {
                        d.moved = true;
                        setTacticDrag({ idx: i, dx, dy, side: card.side });
                      }
                    }}
                    onPointerUp={(e) => {
                      const d = tacticDragRef.current;
                      if (!d || d.idx !== i || d.pointerId !== e.pointerId) return;
                      tacticDragRef.current = null;
                      const dy = e.clientY - d.startY;
                      setTacticDrag(null);
                      try {
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                      } catch {
                        // Ignore
                      }

                      if (d.moved && playable && dy < -75) {
                        setInspectedIdx(-1);
                        onArmTactical(activeHandSide, card.instanceId);
                      } else if (!d.moved) {
                        setInspectedIdx((cur) => (cur === i ? -1 : i));
                      }
                    }}
                    onPointerCancel={() => {
                      tacticDragRef.current = null;
                      setTacticDrag(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (playable) {
                          if (isInspected) {
                            setInspectedIdx(-1);
                            onArmTactical(activeHandSide, card.instanceId);
                          } else {
                            setInspectedIdx(i);
                          }
                        } else {
                          setInspectedIdx((cur) => (cur === i ? -1 : i));
                        }
                      }
                    }}
                    style={{
                      zIndex: isDraggingThis ? 70 : isInspected ? 60 : 10 + i,
                      transform: activeTransform,
                      transition: isDraggingThis
                        ? 'none'
                        : 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s, filter 0.2s, opacity 0.2s',
                    }}
                    className={`animate-tcg-deal-hand absolute bottom-1 flex h-[100px] w-[96px] origin-bottom cursor-pointer touch-none flex-col justify-between rounded-[13px] border-2 bg-gradient-to-b from-[#13223e] to-[#091224] p-1.5 shadow-[0_10px_22px_rgba(0,0,0,0.65)] sm:h-[118px] sm:w-[114px] sm:p-2 lg:h-[130px] lg:w-[122px] ${
                      playable
                        ? isDefense
                          ? 'border-cyan-400 shadow-[0_8px_20px_rgba(0,0,0,0.7),0_0_14px_rgba(34,211,238,0.45)]'
                          : 'border-amber-400 shadow-[0_8px_20px_rgba(0,0,0,0.7),0_0_14px_rgba(251,191,36,0.45)]'
                        : isInspected
                          ? 'border-slate-300 opacity-100'
                          : isDefense
                            ? 'border-cyan-400/35 opacity-80 saturate-50 brightness-75'
                            : 'border-amber-400/35 opacity-80 saturate-50 brightness-75'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/10 text-xs">
                          {card.emoji}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[8.5px] font-black tracking-wide uppercase ${
                            isDefense
                              ? 'bg-cyan-400/20 text-cyan-200'
                              : 'bg-amber-400/20 text-amber-200'
                          }`}
                        >
                          {isDefense ? 'DEF' : 'ATQ'}
                        </span>
                      </div>
                      <div className="font-display mt-0.5 truncate text-[13px] leading-tight font-black text-white sm:mt-1 sm:text-base">
                        {card.shortTitle}
                        {card.id === 'steal' && stealChance > 0 ? ` ${stealChance}%` : ''}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[8.5px] leading-tight text-slate-200 sm:line-clamp-3 sm:text-[9.5px]">
                        {card.description}
                      </div>
                    </div>

                    {isInspected && playable && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedIdx(-1);
                          onArmTactical(activeHandSide, card.instanceId);
                        }}
                        className={`mt-1 w-full cursor-pointer rounded-md py-1 text-[9.5px] font-black uppercase shadow ${
                          isDefense
                            ? 'bg-cyan-400 text-teal-950 hover:bg-cyan-300'
                            : 'bg-amber-400 text-amber-950 hover:bg-amber-300'
                        }`}
                      >
                        Activar
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </footer>
      )}

      {/* Modal "Descubre" (Ojo de Águila) */}
      {cs?.eagleEyeChoices && cs.eagleEyeChoices.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0d172c] p-4 shadow-2xl">
            <div className="font-display text-xl font-black tracking-wide text-amber-300 uppercase">
              🦅 Ojo de Águila — Elige tu destino
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              Selecciona cuál de las 2 cartas del tope del mazo se juega en este turno:
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {cs.eagleEyeChoices.map((choice, idx) => (
                <button
                  key={choice.instanceId}
                  type="button"
                  onClick={() => onResolveEagleEye(idx === 1 ? 1 : 0)}
                  className="animate-tcg-deal-hand cursor-pointer rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#172542] to-[#0b1326] p-3 text-center shadow-lg transition hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(251,191,36,0.3)]"
                >
                  <div className="mb-1 text-4xl">{choice.emoji}</div>
                  <div className="font-display text-lg font-black text-amber-300 uppercase">
                    {choice.title}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-slate-200">
                    {choice.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
