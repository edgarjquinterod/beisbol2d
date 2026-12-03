import { ChevronRight } from 'lucide-react';
import { getTeamById } from '../data/leagueTeams';
import { formatBattingAvg } from '../engine/gameEngine';
import type { BatterStats, GameState } from '../types/baseball';
import { TeamBadge } from './TeamBadge';

interface LineupSidebarProps {
  game: GameState;
  seasonBatters?: Record<string, BatterStats>;
  bare?: boolean;
}

export function LineupSidebar({ game, seasonBatters, bare = false }: LineupSidebarProps) {
  const battingSide = game.half === 'top' ? 'away' : 'home';
  const battingSlice = game[battingSide];
  const battingTeam = getTeamById(battingSlice.teamId);
  const activeIdx = battingSlice.batterIndex;
  const onDeckIdx = (activeIdx + 1) % battingTeam.lineup.length;

  const content = (
    <>
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <TeamBadge team={battingTeam} size="xs" />
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
              Orden al Bat
            </div>
            <div className="truncate text-xs font-bold text-white">{battingTeam.shortName}</div>
          </div>
        </div>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-slate-200">
          {game.half === 'top' ? 'Visita' : 'Local'}
        </span>
      </div>

      <ol className="flex flex-col gap-1">
        {battingTeam.lineup.map((batter, idx) => {
          const isAtBat = !game.isFinished && idx === activeIdx;
          const isOnDeck = !game.isFinished && idx === onDeckIdx;

          const gStat = game.batterStats[batter.id];
          const sStat = seasonBatters?.[batter.id];
          const totalAb = (sStat?.ab ?? 0) + (gStat?.ab ?? 0);
          const totalH = (sStat?.h ?? 0) + (gStat?.h ?? 0);

          return (
            <li
              key={batter.id}
              className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1 text-[11px] transition ${
                isAtBat
                  ? 'border-amber-400 bg-amber-400/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                  : isOnDeck
                    ? 'border-emerald-400/35 bg-emerald-950/30 text-slate-100'
                    : 'border-transparent bg-[var(--bg-base)]/60 text-slate-300'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`font-mono-stats w-4 shrink-0 text-center text-[11px] font-bold ${
                    isAtBat ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {isAtBat ? <ChevronRight className="inline h-3.5 w-3.5 text-amber-300" /> : idx + 1}
                </span>
                <span className="truncate font-semibold">{batter.name}</span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {isAtBat ? (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-extrabold text-slate-950">
                    AL BAT
                  </span>
                ) : isOnDeck ? (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    SIG
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">{batter.position}</span>
                )}
                <span className="font-mono-stats w-10 text-right text-[11px] font-semibold text-slate-300">
                  {seasonBatters
                    ? formatBattingAvg(totalAb, totalH)
                    : `${gStat?.h ?? 0}-${gStat?.ab ?? 0}`}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );

  if (bare) {
    return <div>{content}</div>;
  }

  return (
    <aside
      aria-label="Orden al Bat en Vivo"
      className="w-64 rounded-2xl border border-slate-700/80 bg-[var(--bg-surface)]/92 p-2.5 shadow-2xl backdrop-blur-md"
    >
      {content}
    </aside>
  );
}
