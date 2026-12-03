import {
  ArrowRightLeft,
  Dices,
  FastForward,
  Home,
  Play,
  RotateCcw,
  SkipForward,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { getTeamById } from '../data/lmpTeams';
import {
  formatBattingAvg,
  formatEra,
  formatInningsPitched,
  getAvailableRelievers,
  getCurrentBatter,
  getGameMvp,
  isAiTurn,
} from '../engine/gameEngine';
import type { AiSpeed, BatterStats, GameState, PitcherStats } from '../types/baseball';
import { getContrastTextColor } from '../utils/colors';
import { DiceFace } from './DiceFace';

export type { AiSpeed };

interface DiceRollerProps {
  game: GameState;
  displayedDice: [number, number];
  isRolling: boolean;
  aiSpeed: AiSpeed;
  onChangeAiSpeed: (speed: AiSpeed) => void;
  onRoll: () => void;
  onSimulateHalfInning: () => void;
  onChangePitcher?: (side: 'away' | 'home', newPitcherId: string) => void;
  onOpenBoxScore: () => void;
  onBackToMenu?: () => void;
  onRematch?: () => void;
  isSeasonGame?: boolean;
  seasonBatters?: Record<string, BatterStats>;
  seasonPitchers?: Record<string, PitcherStats>;
  compact?: boolean;
}

export function DiceRoller({
  game,
  displayedDice,
  isRolling,
  aiSpeed,
  onChangeAiSpeed,
  onRoll,
  onSimulateHalfInning,
  onChangePitcher,
  onOpenBoxScore,
  onBackToMenu,
  onRematch,
  isSeasonGame = false,
  seasonBatters,
  seasonPitchers,
  compact = false,
}: DiceRollerProps) {
  const [showBullpen, setShowBullpen] = useState(false);

  const aiActive = isAiTurn(game);
  const fieldingSide: 'away' | 'home' = game.half === 'top' ? 'home' : 'away';
  const battingTeam = getTeamById(game.half === 'top' ? game.away.teamId : game.home.teamId);
  const fieldingTeam = getTeamById(game[fieldingSide].teamId);
  const fieldingSlice = game[fieldingSide];

  const currentBatter = getCurrentBatter(game);
  const currentPitcher =
    fieldingTeam.pitchers.find((p) => p.id === fieldingSlice.pitcherId) ?? fieldingTeam.pitchers[0];
  const availableRelievers = getAvailableRelievers(game, fieldingSide);
  const canUserRelieve =
    Boolean(onChangePitcher) &&
    availableRelievers.length > 0 &&
    !isRolling &&
    (game.mode === 'hotseat' || fieldingSide === game.userSide);

  const bGame = game.batterStats[currentBatter.id];
  const bSeason = seasonBatters?.[currentBatter.id];
  const bAb = (bSeason?.ab ?? 0) + (bGame?.ab ?? 0);
  const bH = (bSeason?.h ?? 0) + (bGame?.h ?? 0);
  const bHr = (bSeason?.hr ?? 0) + (bGame?.hr ?? 0);
  const bRbi = (bSeason?.rbi ?? 0) + (bGame?.rbi ?? 0);

  const pGame = game.pitcherStats[currentPitcher.id];
  const pSeason = seasonPitchers?.[currentPitcher.id];
  const pOuts = (pSeason?.outsRecorded ?? 0) + (pGame?.outsRecorded ?? 0);
  const pRuns = (pSeason?.r ?? 0) + (pGame?.r ?? 0);
  const pSo = (pSeason?.so ?? 0) + (pGame?.so ?? 0);

  const winnerTeam = game.winnerSide
    ? getTeamById(game.winnerSide === 'away' ? game.away.teamId : game.home.teamId)
    : null;
  const mvp = game.isFinished ? getGameMvp(game) : null;

  return (
    <div
      className={`rounded-2xl border shadow-2xl ${
        compact
          ? 'border-amber-400/35 bg-[var(--bg-surface)]/92 p-2.5 backdrop-blur-md sm:p-3'
          : 'border-amber-400/25 bg-[var(--bg-surface)] p-3.5'
      }`}
    >
      {!game.isFinished ? (
        <>
          {/* Duelo actual: Bateador */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
                {aiActive
                  ? `Batea IA (${battingTeam.shortName})`
                  : `Tu Turno al Bat (${battingTeam.shortName})`}
              </div>
              <div className="truncate text-sm font-bold text-white">
                #{currentBatter.number} {currentBatter.name}{' '}
                <span className="text-xs font-normal text-slate-300">
                  ({currentBatter.position} • {currentBatter.bats === 'L' ? 'Z' : currentBatter.bats === 'S' ? 'A' : 'D'})
                </span>
              </div>
              <div className="font-mono-stats text-[11px] text-slate-300">
                AVG {formatBattingAvg(bAb, bH)} • {bHr} HR • {bRbi} RBI
              </div>
            </div>

            {game.mode === 'ai' && (
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-700 bg-[var(--bg-base)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeAiSpeed('normal')}
                  className={`cursor-pointer rounded-md px-2 py-1 font-bold transition ${
                    aiSpeed === 'normal'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Play className="mr-0.5 inline h-2.5 w-2.5" /> Normal
                </button>
                <button
                  type="button"
                  onClick={() => onChangeAiSpeed('fast')}
                  className={`cursor-pointer rounded-md px-2 py-1 font-bold transition ${
                    aiSpeed === 'fast'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <FastForward className="mr-0.5 inline h-2.5 w-2.5" /> Rápido
                </button>
              </div>
            )}
          </div>

          {/* Duelo actual: Lanzador siempre visible + Relevo de Bullpen */}
          <div className="mt-2 rounded-lg border border-slate-800 bg-[var(--bg-base)]/80 px-2.5 py-1.5 text-[11px] text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate">
                Lanza <strong className="text-sky-300">{fieldingTeam.shortName}</strong>: #
                {currentPitcher.number} {currentPitcher.name} (
                {currentPitcher.throws === 'L' ? 'Z' : 'D'})
              </span>
              {canUserRelieve && (
                <button
                  type="button"
                  onClick={() => setShowBullpen((v) => !v)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <ArrowRightLeft className="h-3 w-3" />
                  Relevar
                </button>
              )}
            </div>
            <div className="font-mono-stats mt-0.5 text-slate-400">
              {formatInningsPitched(pOuts)} IP • ERA {formatEra(pRuns, pOuts, game.totalInnings)} •{' '}
              {pSo} SO
            </div>

            {showBullpen && canUserRelieve && (
              <div className="mt-2 flex flex-col gap-1 border-t border-slate-800 pt-1.5">
                <div className="text-[11px] font-bold text-sky-300">
                  Seleccionar relevista ({fieldingTeam.shortName}):
                </div>
                {availableRelievers.map((reliever) => (
                  <button
                    key={reliever.id}
                    type="button"
                    onClick={() => {
                      onChangePitcher?.(fieldingSide, reliever.id);
                      setShowBullpen(false);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-700 bg-[var(--bg-surface)] px-2 py-1 text-left text-[11px] text-white transition hover:border-sky-400"
                  >
                    <span>
                      #{reliever.number} {reliever.name} ({reliever.throws === 'L' ? 'Z' : 'D'})
                    </span>
                    <span className="text-slate-300">{reliever.role}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dados */}
          <div
            className={`flex items-center justify-center gap-4 rounded-xl border border-slate-800 bg-[var(--bg-base)]/90 ${
              compact ? 'my-2 py-2.5' : 'my-2.5 py-3'
            }`}
          >
            <DiceFace
              value={displayedDice[0]}
              size={compact ? 'md' : 'lg'}
              variant={game.lastPlay?.outcome.category === 'hr' ? 'gold' : 'cream'}
              rolling={isRolling}
            />
            <DiceFace
              value={displayedDice[1]}
              size={compact ? 'md' : 'lg'}
              variant={game.lastPlay?.outcome.category === 'hr' ? 'gold' : 'cream'}
              rolling={isRolling}
            />
          </div>

          {/* Botón Lanzar / Simular */}
          <div className="flex flex-col gap-2 sm:flex-row">
            {!aiActive ? (
              <button
                type="button"
                onClick={onRoll}
                disabled={isRolling}
                className={`flex min-h-[46px] flex-1 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-xl bg-amber-400 font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 ${
                  compact ? 'px-3.5 py-2.5 text-sm' : 'px-4 py-2.5 text-sm'
                }`}
              >
                <Dices className="h-4 w-4" />
                {isRolling ? (
                  'Lanzando...'
                ) : (
                  <>
                    Lanzar Dados
                    <span className="hidden lg:inline"> (Espacio)</span>
                  </>
                )}
              </button>
            ) : (
              <>
                <div className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-950/60 px-3 py-2.5 text-xs font-bold text-sky-200">
                  <Dices className="h-4 w-4 motion-safe:animate-spin" />
                  Bateando {battingTeam.shortName}...
                </div>
                <button
                  type="button"
                  onClick={onSimulateHalfInning}
                  disabled={isRolling}
                  className="flex min-h-[46px] cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-wait disabled:opacity-60"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Simular Entrada
                </button>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center py-2 text-center">
          <Trophy className="mb-1 h-7 w-7 text-amber-300" />
          <div className="text-[11px] font-bold tracking-widest text-amber-300 uppercase">
            {game.isWalkOff ? '¡Victoria Walk-Off!' : 'Partido Finalizado'}
          </div>
          <div className="font-display text-2xl text-white">Gana {winnerTeam?.name}</div>
          <div className="font-mono-stats mt-0.5 text-xs text-slate-300">
            Final: {game.away.runs} – {game.home.runs}
          </div>
          {mvp && (
            <div className="mt-2 w-full rounded-xl border border-amber-400/30 bg-[var(--bg-base)]/90 px-3 py-1.5 text-left text-xs">
              <div className="text-[11px] font-extrabold text-amber-300">
                MVP del Partido • {mvp.teamShortName} ({mvp.role})
              </div>
              <div className="font-bold text-white">{mvp.playerName}</div>
              <div className="font-mono-stats text-[11px] text-slate-300">{mvp.summary}</div>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenBoxScore}
            className="mt-2.5 w-full cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
          >
            Ver Box Score Completo
          </button>
          <div className="mt-2 flex w-full gap-2">
            {onRematch && !isSeasonGame && (
              <button
                type="button"
                onClick={onRematch}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[var(--bg-elevated)] px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Revancha
              </button>
            )}
            {onBackToMenu && (
              <button
                type="button"
                onClick={onBackToMenu}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  isSeasonGame
                    ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                    : 'border border-slate-700 bg-[var(--bg-elevated)] text-slate-200 hover:bg-slate-800'
                }`}
              >
                {isSeasonGame ? (
                  <>
                    <Trophy className="h-3.5 w-3.5" /> Guardar y Volver a Temporada
                  </>
                ) : (
                  <>
                    <Home className="h-3.5 w-3.5" /> Volver al Inicio
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface PlayByPlayFeedProps {
  game: GameState;
  maxHeightClass?: string;
}

export function PlayByPlayFeed({ game, maxHeightClass = 'max-h-[265px]' }: PlayByPlayFeedProps) {
  return (
    <div className={`flex flex-col gap-1.5 overflow-y-auto pr-1 ${maxHeightClass}`}>
      {game.playLog.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-400">
          Presiona <strong className="text-amber-300">Lanzar Dados</strong> para cantar ¡Play Ball!
        </div>
      ) : (
        game.playLog.map((play, idx) => {
          const team = getTeamById(play.battingTeamId);
          const badgeColor = getContrastTextColor(team.primaryColor);
          const codeLabel =
            play.outcome.code !== play.effectiveCode
              ? `${play.effectiveCode} (${play.outcome.shortLabel})`
              : play.effectiveCode;
          return (
            <div
              key={play.id}
              className={`flex items-start gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                idx === 0
                  ? 'border-amber-400/40 bg-[var(--bg-elevated)] text-white'
                  : 'border-slate-800/80 bg-[var(--bg-base)]/80 text-slate-300'
              }`}
            >
              <span
                className="mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-extrabold"
                style={{ backgroundColor: team.primaryColor, color: badgeColor }}
              >
                {play.half === 'top' ? '▲' : '▼'}
                {play.inning}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-stats rounded bg-slate-800 px-1.5 text-[11px] font-bold text-amber-300">
                    [{play.d1}-{play.d2}] {codeLabel}
                  </span>
                  {play.runsScored > 0 && (
                    <span className="rounded bg-emerald-500/20 px-1.5 text-[11px] font-bold text-emerald-300">
                      +{play.runsScored} C
                    </span>
                  )}
                </div>
                <p className="mt-0.5 leading-snug">{play.description}</p>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
