import { ArrowLeftRight, X } from 'lucide-react';
import { useEffect } from 'react';
import { getTeamById } from '../data/leagueTeams';
import { formatEra, formatInningsPitched, getAvailableRelievers } from '../engine/gameEngine';
import type { GameState } from '../types/baseball';
import { TeamBadge } from './TeamBadge';

interface BullpenModalProps {
  game: GameState;
  side: 'away' | 'home';
  onSelectPitcher: (newPitcherId: string) => void;
  onClose: () => void;
}

export function BullpenModal({ game, side, onSelectPitcher, onClose }: BullpenModalProps) {
  const team = getTeamById(game[side].teamId);
  const currentPitcher =
    team.pitchers.find((p) => p.id === game[side].pitcherId) ?? team.pitchers[0];
  const relievers = getAvailableRelievers(game, side);
  const stamina = Math.round(game.pitcherStamina?.[side] ?? 100);
  const pitches = game.pitchCount?.[side] ?? 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bullpen-title"
      onClick={onClose}
    >
      <div
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <TeamBadge team={team} size="sm" />
            <div className="min-w-0">
              <h2 id="bullpen-title" className="font-display text-2xl text-sky-300">
                Bullpen — {team.shortName}
              </h2>
              <p className="truncate text-xs text-slate-300">
                En la loma: #{currentPitcher.number} {currentPitcher.name} ({pitches} envíos • {stamina}% energía)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Bullpen"
            className="shrink-0 cursor-pointer rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {relievers.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[var(--bg-base)]/80 p-5 text-center text-xs text-slate-300">
            Ya utilizaste a todos los lanzadores disponibles del roster en este partido.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {relievers.map((p) => {
              const st = game.pitcherStats[p.id];
              const ratings = p.ratings;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-[var(--bg-base)]/80 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white">
                      #{p.number} {p.name}{' '}
                      <span className="text-xs font-normal text-sky-300">
                        ({p.throws === 'L' ? 'Zurdo' : 'Derecho'})
                      </span>
                    </div>
                    <div className="font-mono-stats mt-0.5 text-[11px] text-slate-300">
                      VEL {ratings?.velocity ?? 80} • CTRL {ratings?.control ?? 78} • QUI {ratings?.break ?? 78}
                    </div>
                    {st && (
                      <div className="font-mono-stats text-[10px] text-slate-400">
                        IP {formatInningsPitched(st.outsRecorded)} • ERA{' '}
                        {formatEra(st.r, st.outsRecorded, game.totalInnings)}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPitcher(p.id);
                      onClose();
                    }}
                    className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-sky-400 px-3 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-sky-300"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" /> Relevar
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
