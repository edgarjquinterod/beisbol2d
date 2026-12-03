import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTeamById } from '../data/leagueTeams';
import {
  formatBattingAvg,
  formatEra,
  formatInningsPitched,
} from '../engine/gameEngine';
import type { GameState } from '../types/baseball';
import { TeamBadge } from './TeamBadge';

interface BoxScoreModalProps {
  game: GameState;
  onClose: () => void;
}

export function BoxScoreModal({ game, onClose }: BoxScoreModalProps) {
  const awayTeam = getTeamById(game.away.teamId);
  const homeTeam = getTeamById(game.home.teamId);
  const [tab, setTab] = useState<'away' | 'home'>('away');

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

  const activeTeam = tab === 'away' ? awayTeam : homeTeam;
  const activeSlice = tab === 'away' ? game.away : game.home;
  const usedPitcherIds = activeSlice.usedPitcherIds ?? [activeSlice.pitcherId];

  const totals = activeTeam.lineup.reduce(
    (acc, b) => {
      const st = game.batterStats[b.id];
      return {
        ab: acc.ab + (st?.ab ?? 0),
        r: acc.r + (st?.r ?? 0),
        h: acc.h + (st?.h ?? 0),
        doubles: acc.doubles + (st?.doubles ?? 0),
        triples: acc.triples + (st?.triples ?? 0),
        hr: acc.hr + (st?.hr ?? 0),
        rbi: acc.rbi + (st?.rbi ?? 0),
        bb: acc.bb + (st?.bb ?? 0),
        so: acc.so + (st?.so ?? 0),
      };
    },
    { ab: 0, r: 0, h: 0, doubles: 0, triples: 0, hr: 0, rbi: 0, bb: 0, so: 0 },
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="box-score-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5 sm:py-3.5">
          <div>
            <h2 id="box-score-title" className="font-display text-2xl text-amber-300">
              Box Score del Partido
            </h2>
            <p className="text-xs text-slate-300">
              {awayTeam.shortName} {game.away.runs} — {game.home.runs} {homeTeam.shortName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Box Score"
            className="cursor-pointer rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Selector de equipo */}
        <div className="flex shrink-0 gap-2 border-b border-slate-800 bg-[var(--bg-base)]/80 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => setTab('away')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:justify-start sm:px-3.5 ${
              tab === 'away'
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-[var(--bg-elevated)] text-slate-200 hover:bg-slate-800'
            }`}
          >
            <TeamBadge team={awayTeam} size="xs" />
            <span className="sm:hidden">{awayTeam.shortName} (VIS)</span>
            <span className="hidden sm:inline">{awayTeam.name} (Visita)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('home')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:justify-start sm:px-3.5 ${
              tab === 'home'
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-[var(--bg-elevated)] text-slate-200 hover:bg-slate-800'
            }`}
          >
            <TeamBadge team={homeTeam} size="xs" />
            <span className="sm:hidden">{homeTeam.shortName} (LOC)</span>
            <span className="hidden sm:inline">{homeTeam.name} (Local)</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <h3 className="mb-2 text-xs font-extrabold tracking-wider text-amber-300 uppercase">
            Lineup y Bateo — {activeTeam.name}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="font-mono-stats w-full text-left text-xs">
              <thead className="bg-[var(--bg-base)] text-[11px] text-slate-300">
                <tr>
                  <th className="px-3 py-2">Bateador</th>
                  <th className="px-2 py-2 text-center">POS</th>
                  <th className="px-2 py-2 text-right">AB</th>
                  <th className="px-2 py-2 text-right">C</th>
                  <th className="px-2 py-2 text-right">H</th>
                  <th className="px-2 py-2 text-right">2B</th>
                  <th className="px-2 py-2 text-right">3B</th>
                  <th className="px-2 py-2 text-right">HR</th>
                  <th className="px-2 py-2 text-right">RBI</th>
                  <th className="px-2 py-2 text-right">BB</th>
                  <th className="px-2 py-2 text-right">SO</th>
                  <th className="px-3 py-2 text-right">AVG</th>
                </tr>
              </thead>
              <tbody>
                {activeTeam.lineup.map((b) => {
                  const st = game.batterStats[b.id];
                  return (
                    <tr key={b.id} className="border-t border-slate-800/70 hover:bg-slate-900/40">
                      <td className="px-3 py-1.5 font-sans font-semibold text-white">
                        <span className="mr-1.5 text-slate-400">#{b.number}</span>
                        {b.name}
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-300">{b.position}</td>
                      <td className="px-2 py-1.5 text-right">{st?.ab ?? 0}</td>
                      <td className="px-2 py-1.5 text-right text-amber-300">{st?.r ?? 0}</td>
                      <td className="px-2 py-1.5 text-right font-bold text-emerald-300">
                        {st?.h ?? 0}
                      </td>
                      <td className="px-2 py-1.5 text-right">{st?.doubles ?? 0}</td>
                      <td className="px-2 py-1.5 text-right">{st?.triples ?? 0}</td>
                      <td className="px-2 py-1.5 text-right text-amber-400">{st?.hr ?? 0}</td>
                      <td className="px-2 py-1.5 text-right">{st?.rbi ?? 0}</td>
                      <td className="px-2 py-1.5 text-right text-sky-300">{st?.bb ?? 0}</td>
                      <td className="px-2 py-1.5 text-right text-rose-300">{st?.so ?? 0}</td>
                      <td className="px-3 py-1.5 text-right font-bold text-white">
                        {formatBattingAvg(st?.ab ?? 0, st?.h ?? 0)}
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-slate-700 bg-[var(--bg-base)]/80 font-bold text-white">
                  <td className="px-3 py-2 font-sans" colSpan={2}>
                    Totales del Equipo
                  </td>
                  <td className="px-2 py-2 text-right">{totals.ab}</td>
                  <td className="px-2 py-2 text-right text-amber-300">{totals.r}</td>
                  <td className="px-2 py-2 text-right text-emerald-300">{totals.h}</td>
                  <td className="px-2 py-2 text-right">{totals.doubles}</td>
                  <td className="px-2 py-2 text-right">{totals.triples}</td>
                  <td className="px-2 py-2 text-right text-amber-400">{totals.hr}</td>
                  <td className="px-2 py-2 text-right">{totals.rbi}</td>
                  <td className="px-2 py-2 text-right text-sky-300">{totals.bb}</td>
                  <td className="px-2 py-2 text-right text-rose-300">{totals.so}</td>
                  <td className="px-3 py-2 text-right">
                    {formatBattingAvg(totals.ab, totals.h)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3 className="mt-5 mb-2 text-xs font-extrabold tracking-wider text-sky-300 uppercase">
            Pitcheo — {activeTeam.name}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="font-mono-stats w-full text-left text-xs">
              <thead className="bg-[var(--bg-base)] text-[11px] text-slate-300">
                <tr>
                  <th className="px-3 py-2">Lanzador</th>
                  <th className="px-2 py-2 text-right">IP</th>
                  <th className="px-2 py-2 text-right">H</th>
                  <th className="px-2 py-2 text-right">C</th>
                  <th className="px-2 py-2 text-right">BB</th>
                  <th className="px-2 py-2 text-right">SO</th>
                  <th className="px-2 py-2 text-right">HR</th>
                  <th className="px-3 py-2 text-right">ERA</th>
                </tr>
              </thead>
              <tbody>
                {usedPitcherIds.map((pId) => {
                  const pitcher = activeTeam.pitchers.find((p) => p.id === pId);
                  if (!pitcher) return null;
                  const pStat = game.pitcherStats[pitcher.id];
                  const isCurrent = pitcher.id === activeSlice.pitcherId;
                  return (
                    <tr key={pitcher.id} className="border-t border-slate-800/70">
                      <td className="px-3 py-2 font-sans font-semibold text-white">
                        #{pitcher.number} {pitcher.name}{' '}
                        {isCurrent && !game.isFinished && (
                          <span className="ml-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[11px] text-sky-300">
                            En loma
                          </span>
                        )}
                        {pStat?.w ? (
                          <span className="ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] text-emerald-300">
                            G
                          </span>
                        ) : null}
                        {pStat?.l ? (
                          <span className="ml-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] text-rose-300">
                            P
                          </span>
                        ) : null}
                      </td>
                      <td className="px-2 py-2 text-right">
                        {formatInningsPitched(pStat?.outsRecorded ?? 0)}
                      </td>
                      <td className="px-2 py-2 text-right">{pStat?.h ?? 0}</td>
                      <td className="px-2 py-2 text-right">{pStat?.r ?? 0}</td>
                      <td className="px-2 py-2 text-right">{pStat?.bb ?? 0}</td>
                      <td className="px-2 py-2 text-right text-sky-300">{pStat?.so ?? 0}</td>
                      <td className="px-2 py-2 text-right">{pStat?.hr ?? 0}</td>
                      <td className="px-3 py-2 text-right font-bold text-white">
                        {formatEra(pStat?.r ?? 0, pStat?.outsRecorded ?? 0, game.totalInnings)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
