import { getTeamById } from '../data/leagueTeams';
import type { GameState } from '../types/baseball';
import { getContrastTextColor } from '../utils/colors';

interface PlayByPlayFeedProps {
  game: GameState;
  maxHeightClass?: string;
}

export function PlayByPlayFeed({ game, maxHeightClass = 'max-h-[265px]' }: PlayByPlayFeedProps) {
  return (
    <div className={`flex flex-col gap-1.5 overflow-y-auto pr-1 ${maxHeightClass}`}>
      {game.playLog.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-400">
          ¡Todo listo en el diamante! Saca una carta o lanza para cantar ¡Play Ball!
        </div>
      ) : (
        game.playLog.map((play, idx) => {
          const team = getTeamById(play.battingTeamId);
          const badgeColor = getContrastTextColor(team.primaryColor);
          const tagLabel =
            play.cardTag ??
            (play.outcome.code !== play.effectiveCode
              ? `${play.effectiveCode} (${play.outcome.shortLabel})`
              : play.effectiveCode);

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
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`font-mono-stats rounded px-1.5 text-[11px] font-bold ${
                      play.isJoker
                        ? 'bg-fuchsia-500/25 text-fuchsia-200'
                        : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {play.cardEmoji ? `${play.cardEmoji} ` : ''}
                    {tagLabel}
                  </span>
                  {play.runsScored > 0 && (
                    <span className="rounded bg-emerald-500/20 px-1.5 text-[11px] font-bold text-emerald-300">
                      +{play.runsScored} C
                    </span>
                  )}
                </div>
                <p className="mt-0.5 leading-snug">{play.description}</p>
                {play.tacticalNote && (
                  <p className="mt-0.5 text-[11px] font-semibold text-sky-300">
                    {play.tacticalNote}
                  </p>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
