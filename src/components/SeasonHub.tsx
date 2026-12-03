import { ArrowLeft, Award, BarChart3, Calendar, FastForward, Play, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTeamById, LEAGUE_TEAMS } from '../data/leagueTeams';
import {
  formatBattingAvg,
  formatEra,
  formatInningsPitched,
} from '../engine/gameEngine';
import {
  getNextUserGame,
  sortStandings,
} from '../engine/seasonEngine';
import type { ScheduledGame, SeasonState } from '../types/baseball';
import { TeamBadge } from './TeamBadge';

interface SeasonHubProps {
  season: SeasonState;
  onPlayGame: (game: ScheduledGame) => void;
  onSimulateNextRound: () => void;
  onSimulatePlayoffs: () => void;
  onResetSeason: () => void;
  onBackToMenu: () => void;
}

type SeasonTab = 'standings' | 'leaders' | 'schedule' | 'playoffs';

export function SeasonHub({
  season,
  onPlayGame,
  onSimulateNextRound,
  onSimulatePlayoffs,
  onResetSeason,
  onBackToMenu,
}: SeasonHubProps) {
  const [tab, setTab] = useState<SeasonTab>(
    season.phase === 'regular' ? 'standings' : 'playoffs',
  );
  const [rosterTeamId, setRosterTeamId] = useState<string>(season.userTeamId);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (season.phase !== 'regular') {
      setTab('playoffs');
    }
  }, [season.phase]);

  const userTeam = getTeamById(season.userTeamId);
  const sortedStandings = sortStandings(season.standings);
  const leader = sortedStandings[0];
  const nextUserGame = getNextUserGame(season);
  const championTeam = season.championTeamId ? getTeamById(season.championTeamId) : null;

  const userStanding = season.standings[userTeam.id];
  const completedRounds = Math.max(
    1,
    (userStanding?.w ?? 0) + (userStanding?.l ?? 0),
  );
  const minQualifiedAb = Math.max(3, Math.floor(completedRounds * 1.5));
  const minQualifiedOuts = Math.max(3, completedRounds * 3);

  // Líderes de bateo y pitcheo
  const allBatters = LEAGUE_TEAMS.flatMap((t) =>
    t.lineup.map((b) => ({
      batter: b,
      team: t,
      stat: season.batterStats[b.id],
    })),
  );
  const qualifiedBatters = allBatters.filter((x) => (x.stat?.ab ?? 0) >= minQualifiedAb);
  const avgLeaders = [...(qualifiedBatters.length ? qualifiedBatters : allBatters)]
    .sort((a, b) => {
      const avgA = (a.stat?.ab ?? 0) > 0 ? a.stat.h / a.stat.ab : 0;
      const avgB = (b.stat?.ab ?? 0) > 0 ? b.stat.h / b.stat.ab : 0;
      return avgB - avgA || (b.stat?.h ?? 0) - (a.stat?.h ?? 0);
    })
    .slice(0, 6);

  const hrLeaders = [...allBatters]
    .sort((a, b) => (b.stat?.hr ?? 0) - (a.stat?.hr ?? 0) || (b.stat?.rbi ?? 0) - (a.stat?.rbi ?? 0))
    .slice(0, 6);

  const rbiLeaders = [...allBatters]
    .sort((a, b) => (b.stat?.rbi ?? 0) - (a.stat?.rbi ?? 0) || (b.stat?.hr ?? 0) - (a.stat?.hr ?? 0))
    .slice(0, 6);

  const allPitchers = LEAGUE_TEAMS.flatMap((t) =>
    t.pitchers.map((p) => ({
      pitcher: p,
      team: t,
      stat: season.pitcherStats[p.id],
    })),
  ).filter((x) => (x.stat?.outsRecorded ?? 0) > 0);

  const qualifiedPitchers = allPitchers.filter(
    (x) => (x.stat?.outsRecorded ?? 0) >= minQualifiedOuts,
  );
  const eraPool = qualifiedPitchers.length ? qualifiedPitchers : allPitchers;
  const eraLeaders = [...eraPool]
    .sort((a, b) => {
      const eraA = a.stat.r / (a.stat.outsRecorded / 3);
      const eraB = b.stat.r / (b.stat.outsRecorded / 3);
      return (
        eraA - eraB ||
        b.stat.outsRecorded - a.stat.outsRecorded ||
        b.stat.so - a.stat.so
      );
    })
    .slice(0, 6);

  const soLeaders = [...allPitchers]
    .sort((a, b) => (b.stat?.so ?? 0) - (a.stat?.so ?? 0))
    .slice(0, 6);

  const rosterTeam = getTeamById(rosterTeamId);

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">
      {/* Cabecera de Temporada */}
      <div className="mb-5 flex flex-col gap-4 rounded-3xl border border-emerald-400/25 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <TeamBadge team={userTeam} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBackToMenu}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-[var(--bg-base)] px-2.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:text-white"
              >
                <ArrowLeft className="h-3 w-3" /> Menú
              </button>
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 uppercase">
                {season.phase === 'regular'
                  ? `Rol Regular • Jornada ${season.currentRound}/${season.scheduleLength}`
                  : season.phase === 'semifinals'
                    ? 'Playoffs • Semifinales'
                    : season.phase === 'final'
                      ? 'Playoffs • Serie Final'
                      : 'Temporada Finalizada'}
              </span>
            </div>
            <h1 className="font-display mt-1 text-3xl text-white sm:text-4xl">
              {userTeam.name}
            </h1>
            <p className="text-xs text-slate-300">
              Récord: {userStanding?.w ?? 0}G - {userStanding?.l ?? 0}P • Partidos a{' '}
              {season.totalInnings} entradas
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {nextUserGame && (
            <button
              type="button"
              onClick={() => onPlayGame(nextUserGame)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 sm:w-auto"
            >
              <Play className="h-4 w-4 fill-current" />
              Jugar vs{' '}
              {
                getTeamById(
                  nextUserGame.awayTeamId === season.userTeamId
                    ? nextUserGame.homeTeamId
                    : nextUserGame.awayTeamId,
                ).shortName
              }
            </button>
          )}

          {season.phase === 'regular' && nextUserGame && (
            <button
              type="button"
              onClick={onSimulateNextRound}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3.5 py-3 text-xs font-bold text-slate-200 transition hover:bg-[var(--bg-elevated)]"
            >
              <FastForward className="h-4 w-4 text-sky-400" />
              Simular Jornada
            </button>
          )}

          {(season.phase === 'semifinals' || season.phase === 'final') && !nextUserGame && (
            <button
              type="button"
              onClick={onSimulatePlayoffs}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-3 text-xs font-extrabold text-slate-950 transition hover:bg-sky-300"
            >
              <FastForward className="h-4 w-4" />
              Simular Resto de Playoffs
            </button>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/30 px-3 py-3 text-xs font-bold text-rose-200 transition hover:bg-rose-900/40"
              title="Borrar temporada actual"
            >
              <RotateCcw className="h-4 w-4" /> Reiniciar
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-3 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetSeason();
                }}
                className="cursor-pointer rounded-xl bg-rose-500 px-3 py-3 text-xs font-extrabold text-white hover:bg-rose-400"
              >
                Confirmar Reinicio
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Banner de Campeón */}
      {championTeam && (
        <div className="mb-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-amber-300/60 bg-amber-500/15 p-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <Trophy className="h-9 w-9 text-amber-300" />
            <div>
              <div className="text-xs font-extrabold tracking-widest text-amber-300 uppercase">
                Campeón de la Liga Mexicana del Pacífico
              </div>
              <div className="font-display text-3xl text-white">{championTeam.name}</div>
            </div>
          </div>
          <TeamBadge team={championTeam} size="md" />
        </div>
      )}

      {/* Pestañas */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {(
          [
            { id: 'standings', label: 'Posiciones', icon: Trophy },
            { id: 'leaders', label: 'Estadísticas', icon: BarChart3 },
            { id: 'schedule', label: 'Calendario', icon: Calendar },
            { id: 'playoffs', label: 'Playoffs', icon: Award },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:justify-start sm:px-4 sm:py-2 ${
              tab === id
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-800 bg-[var(--bg-surface)] text-slate-200 hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" /> {label}
          </button>
        ))}
      </div>

      {/* Tab: Standings */}
      {tab === 'standings' && (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[var(--bg-surface)] shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <h2 className="font-display text-xl text-amber-300">Tabla General Liga del Barrio</h2>
            <span className="text-xs text-emerald-300">Top 4 clasifican a Playoffs</span>
          </div>
          <div className="overflow-x-auto">
            <table className="font-mono-stats w-full text-left text-xs">
              <thead className="bg-[var(--bg-base)] text-[11px] text-slate-300">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-3 py-2.5">Equipo</th>
                  <th className="px-3 py-2.5 text-right">G</th>
                  <th className="px-3 py-2.5 text-right">P</th>
                  <th className="px-3 py-2.5 text-right">PCT</th>
                  <th className="px-3 py-2.5 text-right" title="Juegos de Diferencia">
                    JD
                  </th>
                  <th className="px-3 py-2.5 text-right" title="Diferencial de Carreras (CA - CR)">
                    +/-
                  </th>
                  <th className="px-3 py-2.5 text-right">CA</th>
                  <th className="px-3 py-2.5 text-right">CR</th>
                  <th className="px-4 py-2.5 text-right">RACHA</th>
                </tr>
              </thead>
              <tbody>
                {sortedStandings.map((row, idx) => {
                  const team = getTeamById(row.teamId);
                  const gamesPlayed = row.w + row.l;
                  const pct =
                    gamesPlayed > 0 ? (row.w / gamesPlayed).toFixed(3).replace(/^0/, '') : '.000';
                  const gb = (leader.w - row.w + (row.l - leader.l)) / 2;
                  const runDiff = row.rs - row.ra;
                  const isUser = row.teamId === season.userTeamId;
                  const inPlayoffs = idx < 4;
                  return (
                    <tr
                      key={row.teamId}
                      className={`border-t border-slate-800/70 ${
                        isUser ? 'bg-amber-400/10' : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-bold">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                            inPlayoffs
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-sans">
                        <div className="flex items-center gap-2.5">
                          <TeamBadge team={team} size="xs" />
                          <span className="font-bold text-white">{team.name}</span>
                          {isUser && (
                            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                              TÚ
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-emerald-300">{row.w}</td>
                      <td className="px-3 py-2.5 text-right text-rose-300">{row.l}</td>
                      <td className="px-3 py-2.5 text-right text-white">{pct}</td>
                      <td className="px-3 py-2.5 text-right text-slate-300">
                        {gb <= 0 ? '—' : gb.toFixed(1)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-semibold ${
                          runDiff > 0
                            ? 'text-emerald-300'
                            : runDiff < 0
                              ? 'text-rose-300'
                              : 'text-slate-300'
                        }`}
                      >
                        {runDiff > 0 ? `+${runDiff}` : runDiff}
                      </td>
                      <td className="px-3 py-2.5 text-right">{row.rs}</td>
                      <td className="px-3 py-2.5 text-right">{row.ra}</td>
                      <td className="px-4 py-2.5 text-right font-bold">
                        {row.streak > 0 ? (
                          <span className="text-emerald-300">G{row.streak}</span>
                        ) : row.streak < 0 ? (
                          <span className="text-rose-300">P{Math.abs(row.streak)}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Leaders & Team Stats */}
      {tab === 'leaders' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: `Líderes de Bateo (AVG ≥ ${minQualifiedAb} AB)`,
                rows: avgLeaders.map((x) => ({
                  id: x.batter.id,
                  name: x.batter.name,
                  team: x.team,
                  val: formatBattingAvg(x.stat?.ab ?? 0, x.stat?.h ?? 0),
                  sub: `${x.stat?.h ?? 0}/${x.stat?.ab ?? 0}`,
                })),
              },
              {
                title: 'Jonrones (HR)',
                rows: hrLeaders.map((x) => ({
                  id: x.batter.id,
                  name: x.batter.name,
                  team: x.team,
                  val: String(x.stat?.hr ?? 0),
                  sub: `${x.stat?.rbi ?? 0} RBI`,
                })),
              },
              {
                title: 'Carreras Producidas (RBI)',
                rows: rbiLeaders.map((x) => ({
                  id: x.batter.id,
                  name: x.batter.name,
                  team: x.team,
                  val: String(x.stat?.rbi ?? 0),
                  sub: `${x.stat?.hr ?? 0} HR`,
                })),
              },
              {
                title: `Efectividad (ERA ≥ ${formatInningsPitched(minQualifiedOuts)} IP)`,
                rows: eraLeaders.map((x) => ({
                  id: x.pitcher.id,
                  name: x.pitcher.name,
                  team: x.team,
                  val: formatEra(
                    x.stat?.r ?? 0,
                    x.stat?.outsRecorded ?? 0,
                    season.totalInnings,
                  ),
                  sub: `${formatInningsPitched(x.stat?.outsRecorded ?? 0)} IP`,
                })),
              },
              {
                title: 'Ponches (SO)',
                rows: soLeaders.map((x) => ({
                  id: x.pitcher.id,
                  name: x.pitcher.name,
                  team: x.team,
                  val: String(x.stat?.so ?? 0),
                  sub: `${x.stat?.w ?? 0}G-${x.stat?.l ?? 0}P`,
                })),
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-lg"
              >
                <h3 className="font-display mb-2.5 text-lg text-amber-300">{card.title}</h3>
                <div className="divide-y divide-slate-800/70">
                  {card.rows.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                      Sin estadísticas aún.
                    </div>
                  ) : (
                    card.rows.map((r, i) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono-stats w-4 text-slate-400">{i + 1}.</span>
                          <TeamBadge team={r.team} size="xs" />
                          <div className="min-w-0">
                            <div className="truncate font-bold text-white">{r.name}</div>
                            <div className="text-[11px] text-slate-300">
                              {r.team.shortName} • {r.sub}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-stats text-sm font-bold text-emerald-300">
                          {r.val}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Estadísticas completas de Bateo y Pitcheo por equipo */}
          <div className="rounded-2xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl text-white">
                Estadísticas Acumuladas por Equipo
              </h3>
              <select
                value={rosterTeamId}
                onChange={(e) => setRosterTeamId(e.target.value)}
                aria-label="Seleccionar equipo para ver estadísticas"
                className="rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-white"
              >
                {LEAGUE_TEAMS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="font-mono-stats w-full text-left text-xs">
                <thead className="bg-[var(--bg-base)] text-[11px] text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Bateador</th>
                    <th className="px-2 py-2 text-right">JJ</th>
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
                  {rosterTeam.lineup.map((b) => {
                    const st = season.batterStats[b.id];
                    return (
                      <tr key={b.id} className="border-t border-slate-800/70">
                        <td className="px-3 py-1.5 font-sans font-semibold text-white">
                          #{b.number} {b.name}{' '}
                          <span className="text-[11px] text-slate-400">({b.position})</span>
                        </td>
                        <td className="px-2 py-1.5 text-right">{st?.g ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{st?.ab ?? 0}</td>
                        <td className="px-2 py-1.5 text-right text-amber-300">{st?.r ?? 0}</td>
                        <td className="px-2 py-1.5 text-right text-emerald-300">{st?.h ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{st?.doubles ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{st?.triples ?? 0}</td>
                        <td className="px-2 py-1.5 text-right text-amber-400">{st?.hr ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{st?.rbi ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{st?.bb ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{st?.so ?? 0}</td>
                        <td className="px-3 py-1.5 text-right font-bold text-white">
                          {formatBattingAvg(st?.ab ?? 0, st?.h ?? 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h4 className="mt-4 mb-2 text-xs font-extrabold tracking-wider text-sky-300 uppercase">
              Pitcheo — {rosterTeam.name}
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="font-mono-stats w-full text-left text-xs">
                <thead className="bg-[var(--bg-base)] text-[11px] text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Lanzador</th>
                    <th className="px-2 py-2 text-right">JJ</th>
                    <th className="px-2 py-2 text-right">G</th>
                    <th className="px-2 py-2 text-right">P</th>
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
                  {rosterTeam.pitchers.map((p) => {
                    const ps = season.pitcherStats[p.id];
                    return (
                      <tr key={p.id} className="border-t border-slate-800/70">
                        <td className="px-3 py-1.5 font-sans font-semibold text-white">
                          #{p.number} {p.name}{' '}
                          <span className="text-[11px] text-slate-400">({p.role})</span>
                        </td>
                        <td className="px-2 py-1.5 text-right">{ps?.g ?? 0}</td>
                        <td className="px-2 py-1.5 text-right text-emerald-300">{ps?.w ?? 0}</td>
                        <td className="px-2 py-1.5 text-right text-rose-300">{ps?.l ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">
                          {formatInningsPitched(ps?.outsRecorded ?? 0)}
                        </td>
                        <td className="px-2 py-1.5 text-right">{ps?.h ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{ps?.r ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{ps?.bb ?? 0}</td>
                        <td className="px-2 py-1.5 text-right text-sky-300">{ps?.so ?? 0}</td>
                        <td className="px-2 py-1.5 text-right">{ps?.hr ?? 0}</td>
                        <td className="px-3 py-1.5 text-right font-bold text-white">
                          {formatEra(ps?.r ?? 0, ps?.outsRecorded ?? 0, season.totalInnings)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Schedule */}
      {tab === 'schedule' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: season.scheduleLength }, (_, idx) => idx + 1).map((round) => {
            const roundGames = season.schedule.filter((g) => g.round === round);
            return (
              <div
                key={round}
                className={`rounded-2xl border p-4 ${
                  round === season.currentRound && season.phase === 'regular'
                    ? 'border-amber-400/50 bg-[var(--bg-elevated)]'
                    : 'border-slate-800 bg-[var(--bg-surface)]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-lg text-amber-300">Jornada {round}</span>
                  {round === season.currentRound && season.phase === 'regular' && (
                    <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      ACTUAL
                    </span>
                  )}
                </div>
                <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[var(--bg-base)]/70">
                  {roundGames.map((g) => {
                    const away = getTeamById(g.awayTeamId);
                    const home = getTeamById(g.homeTeamId);
                    return (
                      <div
                        key={g.id}
                        className={`flex items-center justify-between px-3 py-2 text-xs ${
                          g.isUserGame ? 'bg-amber-500/10' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <TeamBadge team={away} size="xs" />
                          <span className="font-bold text-white">{away.shortName}</span>
                          <span className="text-slate-400">@</span>
                          <TeamBadge team={home} size="xs" />
                          <span className="font-bold text-white">{home.shortName}</span>
                        </div>
                        <div className="font-mono-stats font-bold">
                          {g.played ? (
                            <span className="text-emerald-300">
                              {g.awayRuns} - {g.homeRuns}
                            </span>
                          ) : (
                            <span className="text-slate-400">Pendiente</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab: Playoffs */}
      {tab === 'playoffs' && (
        <div className="rounded-2xl border border-slate-800 bg-[var(--bg-surface)] p-5 shadow-xl">
          {season.phase === 'regular' ? (
            <div className="py-10 text-center text-sm text-slate-300">
              Completa el Rol Regular de {season.scheduleLength} jornadas para abrir los Playoffs
              entre los 4 mejores equipos (Semifinales a 2 de 3 y Serie Final a 3 de 5).
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="flex flex-col gap-4">
                <h3 className="font-display text-2xl text-amber-300">Semifinales (Al mejor de 3)</h3>
                {season.semifinals.map((series) => {
                  const high = getTeamById(series.higherSeedId);
                  const low = getTeamById(series.lowerSeedId);
                  const visibleGames = series.games.filter(
                    (g) => g.played || !series.winnerId,
                  );
                  return (
                    <div
                      key={series.id}
                      className="rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 p-4"
                    >
                      <div className="mb-2 text-xs font-bold text-slate-300 uppercase">
                        {series.label}
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <div className="flex items-center gap-2">
                          <TeamBadge team={high} size="sm" />
                          <span className="font-bold text-white">{high.name}</span>
                        </div>
                        <span className="font-display text-2xl text-amber-300">
                          {series.higherSeedWins}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <div className="flex items-center gap-2">
                          <TeamBadge team={low} size="sm" />
                          <span className="font-bold text-white">{low.name}</span>
                        </div>
                        <span className="font-display text-2xl text-amber-300">
                          {series.lowerSeedWins}
                        </span>
                      </div>

                      <div className="mt-3 divide-y divide-slate-800/80 border-t border-slate-800 pt-2 text-xs">
                        {visibleGames.map((g, gIdx) => {
                          const away = getTeamById(g.awayTeamId);
                          const home = getTeamById(g.homeTeamId);
                          return (
                            <div
                              key={g.id}
                              className="flex items-center justify-between py-1.5 text-slate-300"
                            >
                              <span>
                                J{gIdx + 1}: {away.shortName} @ {home.shortName}
                              </span>
                              <span className="font-mono-stats font-bold">
                                {g.played ? (
                                  <span className="text-emerald-300">
                                    {g.awayRuns} - {g.homeRuns}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Pendiente</span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-4">
                <h3 className="font-display text-2xl text-emerald-300">
                  Serie Final Liga del Barrio (Al mejor de 5)
                </h3>
                {season.finalSeries ? (
                  <div className="rounded-2xl border border-amber-400/50 bg-[var(--bg-base)]/90 p-5">
                    {(() => {
                      const fs = season.finalSeries;
                      const high = getTeamById(fs.higherSeedId);
                      const low = getTeamById(fs.lowerSeedId);
                      const visibleGames = fs.games.filter((g) => g.played || !fs.winnerId);
                      return (
                        <>
                          <div className="flex items-center justify-between py-2">
                            <div className="flex items-center gap-3">
                              <TeamBadge team={high} size="md" />
                              <span className="text-base font-bold text-white">{high.name}</span>
                            </div>
                            <span className="font-display text-3xl text-amber-300">
                              {fs.higherSeedWins}
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-2">
                            <div className="flex items-center gap-3">
                              <TeamBadge team={low} size="md" />
                              <span className="text-base font-bold text-white">{low.name}</span>
                            </div>
                            <span className="font-display text-3xl text-amber-300">
                              {fs.lowerSeedWins}
                            </span>
                          </div>

                          <div className="mt-3 divide-y divide-slate-800/80 border-t border-slate-800 pt-2 text-xs">
                            {visibleGames.map((g, gIdx) => {
                              const away = getTeamById(g.awayTeamId);
                              const home = getTeamById(g.homeTeamId);
                              return (
                                <div
                                  key={g.id}
                                  className="flex items-center justify-between py-1.5 text-slate-300"
                                >
                                  <span>
                                    J{gIdx + 1}: {away.shortName} @ {home.shortName}
                                  </span>
                                  <span className="font-mono-stats font-bold">
                                    {g.played ? (
                                      <span className="text-emerald-300">
                                        {g.awayRuns} - {g.homeRuns}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400">Pendiente</span>
                                    )}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-400">
                    Esperando a los ganadores de las Semifinales.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
