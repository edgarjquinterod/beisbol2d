import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Megaphone,
  Music,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Swords,
  Table2,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { getTeamById, LMP_TEAMS } from '../data/lmpTeams';
import type { AiSpeed, GameMode, GameplayStyle, SeasonState } from '../types/baseball';
import { getAppVersionLabel } from '../utils/version';
import { DiceTablePanel } from './DiceTablePanel';
import { TeamBadge } from './TeamBadge';

type MenuView =
  | 'arcade'
  | 'exhibition-step1'
  | 'exhibition-step2'
  | 'season-choice'
  | 'season-step1'
  | 'season-step2'
  | 'options'
  | 'rules';

interface MainMenuProps {
  existingSeason: SeasonState | null;
  hasActiveGame: boolean;
  onResumeActiveGame: () => void;
  onStartExhibition: (config: {
    awayTeamId: string;
    homeTeamId: string;
    mode: GameMode;
    gameplayStyle: GameplayStyle;
    userSide: 'away' | 'home';
    totalInnings: 3 | 5 | 9;
    pitcherIndices: { away: number; home: number };
  }) => void;
  onContinueSeason: () => void;
  onStartNewSeason: (config: {
    userTeamId: string;
    scheduleLength: 9 | 18;
    totalInnings: 3 | 5 | 9;
    gameplayStyle: GameplayStyle;
  }) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  vendorsEnabled: boolean;
  onToggleVendors: () => void;
  aiSpeed: AiSpeed;
  onChangeAiSpeed: (speed: AiSpeed) => void;
  onClearAllData: () => void;
}

export function MainMenu({
  existingSeason,
  hasActiveGame,
  onResumeActiveGame,
  onStartExhibition,
  onContinueSeason,
  onStartNewSeason,
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  vendorsEnabled,
  onToggleVendors,
  aiSpeed,
  onChangeAiSpeed,
  onClearAllData,
}: MainMenuProps) {
  const [view, setView] = useState<MenuView>('arcade');

  // Estado del wizard de Exhibición
  const [mode, setMode] = useState<GameMode>('ai');
  const [exhStyle, setExhStyle] = useState<GameplayStyle>('show');
  const [awayTeamId, setAwayTeamId] = useState<string>('cul');
  const [homeTeamId, setHomeTeamId] = useState<string>('hmo');
  const [awayPitcherIdx, setAwayPitcherIdx] = useState<number>(0);
  const [homePitcherIdx, setHomePitcherIdx] = useState<number>(0);
  const [userSide, setUserSide] = useState<'away' | 'home'>('home');
  const [exhInnings, setExhInnings] = useState<3 | 5 | 9>(9);

  // Estado del wizard de Temporada
  const [seasonTeamId, setSeasonTeamId] = useState<string>('hmo');
  const [scheduleLength, setScheduleLength] = useState<9 | 18>(9);
  const [seasonInnings, setSeasonInnings] = useState<3 | 5 | 9>(9);
  const [seasonStyle, setSeasonStyle] = useState<GameplayStyle>('show');

  // Estado de Opciones
  const [showDiceRef, setShowDiceRef] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const awayTeam = getTeamById(awayTeamId);
  const homeTeam = getTeamById(homeTeamId);
  const seasonTeam = getTeamById(seasonTeamId);

  const existingUserStanding = existingSeason
    ? existingSeason.standings[existingSeason.userTeamId]
    : null;
  const existingUserTeam = existingSeason ? getTeamById(existingSeason.userTeamId) : null;

  /* -------------------- VISTA 1: MENÚ PRINCIPAL -------------------- */
  if (view === 'arcade') {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-2xl flex-col items-center justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="w-full rounded-3xl border border-amber-400/25 bg-[var(--bg-surface)] p-4 text-center shadow-2xl sm:p-9">
          <h1 className="font-display text-5xl tracking-wider text-white sm:text-6xl">
            TABLERO BÉISBOL <span className="text-amber-400">LMP</span>
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-300">
            Béisbol de mesa con 2 dados (2d6) y los 10 clubes de la Liga Mexicana del Pacífico.
          </p>

          {hasActiveGame && (
            <button
              type="button"
              onClick={onResumeActiveGame}
              className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-emerald-300/60 bg-emerald-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-300 active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-current" /> Continuar Partido Pausado
            </button>
          )}

          {/* 4 Accesos Principales */}
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setView('exhibition-step1')}
              className="group flex w-full cursor-pointer items-center justify-between rounded-2xl bg-amber-400 px-5 py-4 text-left text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-[0.99]"
            >
              <div className="flex items-center gap-3.5">
                <Swords className="h-6 w-6" />
                <div>
                  <div className="font-display text-2xl leading-none tracking-wider">Exhibición</div>
                  <div className="mt-0.5 text-xs font-bold text-slate-900">
                    Partido rápido 1P vs IA o 2 Jugadores
                  </div>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => setView(existingSeason ? 'season-choice' : 'season-step1')}
              className="group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-emerald-400/40 bg-[var(--bg-elevated)] px-5 py-4 text-left text-white transition hover:border-emerald-400 hover:bg-slate-800 active:scale-[0.99]"
            >
              <div className="flex items-center gap-3.5">
                <Trophy className="h-6 w-6 text-emerald-400" />
                <div>
                  <div className="font-display text-2xl leading-none tracking-wider">
                    Temporada LMP
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    {existingSeason && existingUserTeam && existingUserStanding
                      ? `En curso: ${existingUserTeam.shortName} (${existingUserStanding.w}G-${existingUserStanding.l}P)`
                      : 'Liga de 10 equipos, estadísticas y Playoffs'}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-emerald-400 transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                setView('options');
              }}
              className="group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 px-5 py-3.5 text-left text-white transition hover:border-slate-500 hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
            >
              <div className="flex items-center gap-3.5">
                <Settings className="h-5 w-5 text-sky-300" />
                <div>
                  <div className="font-display text-xl leading-none tracking-wider">Opciones</div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    Música de órgano, afición, vendedores y velocidad IA
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => setView('rules')}
              className="group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 px-5 py-3.5 text-left text-white transition hover:border-amber-400/50 hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
            >
              <div className="flex items-center gap-3.5">
                <BookOpen className="h-5 w-5 text-amber-300" />
                <div>
                  <div className="font-display text-xl leading-none tracking-wider">
                    Reglas y Tabla 21
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    Combinaciones 2d6, Doble Play, Fly de Sacrificio y Walk-Off
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1" />
            </button>
          </div>

          <div className="mt-5 flex justify-center">
            <span className="font-mono-stats rounded-full border border-slate-700/80 bg-[var(--bg-base)]/80 px-3 py-1 text-[11px] font-semibold text-slate-400">
              {getAppVersionLabel()}
            </span>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------- EXHIBICIÓN PASO 1: MODALIDAD Y ENTRADAS -------------------- */
  if (view === 'exhibition-step1') {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-xl flex-col justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('arcade')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Inicio
            </button>
            <span className="text-xs font-bold text-amber-300">Exhibición • Paso 1 de 2</span>
          </div>

          <h2 className="font-display text-3xl text-white">Modalidad del Partido</h2>
          <p className="mt-1 text-xs text-slate-300">
            Elige quién controla los turnos y cuántas entradas durará el encuentro.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                mode === 'ai'
                  ? 'border-amber-400 bg-amber-400/15 text-amber-100 ring-1 ring-amber-400'
                  : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300 hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Swords className="mb-2 h-5 w-5 text-amber-300" />
              <div className="text-sm font-bold text-white">1 Jugador vs IA</div>
              <div className="mt-0.5 text-xs text-slate-300">
                Enfréntate a la máquina en el estadio
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode('hotseat')}
              className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                mode === 'hotseat'
                  ? 'border-amber-400 bg-amber-400/15 text-amber-100 ring-1 ring-amber-400'
                  : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300 hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Users className="mb-2 h-5 w-5 text-sky-300" />
              <div className="text-sm font-bold text-white">2 Jugadores Local</div>
              <div className="mt-0.5 text-xs text-slate-300">
                Turnos alternados en el mismo dispositivo
              </div>
            </button>
          </div>

          <div className="mt-5">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Estilo de Gameplay
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setExhStyle('show')}
                className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                  exhStyle === 'show'
                    ? 'border-amber-400 bg-amber-400/15 text-white ring-1 ring-amber-400'
                    : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300 hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="text-xs font-extrabold text-amber-300">MLB The Show (Interactivo)</div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  PCI, Timing, Medidor de Pitcheo • Ratón, Teclado y Control
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExhStyle('dice')}
                className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                  exhStyle === 'dice'
                    ? 'border-sky-400 bg-sky-400/15 text-white ring-1 ring-sky-400'
                    : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300 hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="text-xs font-extrabold text-sky-300">Clásico 2d6 (Tablero)</div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  Tirada de 2 dados y tabla oficial de 21 jugadas
                </div>
              </button>
            </div>
          </div>

          <div className="mt-5">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Duración
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {([3, 5, 9] as const).map((inn) => (
                <button
                  key={inn}
                  type="button"
                  onClick={() => setExhInnings(inn)}
                  className={`cursor-pointer rounded-xl border py-2.5 text-xs font-bold transition ${
                    exhInnings === inn
                      ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200'
                      : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300 hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {inn} Entradas
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setView('exhibition-step2')}
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300"
          >
            Siguiente: Elegir Equipos <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- EXHIBICIÓN PASO 2: ELEGIR EQUIPOS Y ABRIDORES -------------------- */
  if (view === 'exhibition-step2') {
    return (
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('exhibition-step1')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Atrás
            </button>
            <span className="text-xs font-bold text-amber-300">Exhibición • Paso 2 de 2</span>
          </div>

          {/* Resumen duelo + abridores + bando si es 1P vs IA */}
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-700/80 bg-[var(--bg-base)]/90 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-center gap-4">
                <div className="flex items-center gap-2.5">
                  <TeamBadge team={awayTeam} size="md" />
                  <div>
                    <div className="text-[11px] font-bold text-sky-300 uppercase">Visita</div>
                    <div className="font-display text-2xl text-white">{awayTeam.shortName}</div>
                  </div>
                </div>
                <span className="font-display text-2xl text-amber-400">VS</span>
                <div className="flex items-center gap-2.5">
                  <div className="text-right">
                    <div className="text-[11px] font-bold text-amber-300 uppercase">Local</div>
                    <div className="font-display text-2xl text-white">{homeTeam.shortName}</div>
                  </div>
                  <TeamBadge team={homeTeam} size="md" />
                </div>
              </div>

              {mode === 'ai' && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-xs font-bold text-slate-300">Tú juegas como:</span>
                  <button
                    type="button"
                    onClick={() => setUserSide('away')}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      userSide === 'away'
                        ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                        : 'border-slate-700 bg-[var(--bg-surface)] text-slate-300'
                    }`}
                  >
                    Visita ({awayTeam.shortName})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserSide('home')}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      userSide === 'home'
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-slate-700 bg-[var(--bg-surface)] text-slate-300'
                    }`}
                  >
                    Local ({homeTeam.shortName})
                  </button>
                </div>
              )}
            </div>

            {/* Selección de abridor */}
            <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-3 sm:grid-cols-2">
              <label className="flex flex-col items-stretch gap-1 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <span className="font-bold text-sky-300">Abridor {awayTeam.shortName}:</span>
                <select
                  value={awayPitcherIdx}
                  onChange={(e) => setAwayPitcherIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-white sm:w-auto sm:py-1"
                >
                  {awayTeam.pitchers.map((p, idx) => (
                    <option key={p.id} value={idx}>
                      #{p.number} {p.name} ({p.throws === 'L' ? 'Z' : 'D'})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col items-stretch gap-1 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <span className="font-bold text-amber-300">Abridor {homeTeam.shortName}:</span>
                <select
                  value={homePitcherIdx}
                  onChange={(e) => setHomePitcherIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-white sm:w-auto sm:py-1"
                >
                  {homeTeam.pitchers.map((p, idx) => (
                    <option key={p.id} value={idx}>
                      #{p.number} {p.name} ({p.throws === 'L' ? 'Z' : 'D'})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Lista de 10 equipos con divisores limpios */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LMP_TEAMS.map((team) => {
              const isAway = team.id === awayTeamId;
              const isHome = team.id === homeTeamId;
              return (
                <div
                  key={team.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 transition ${
                    isAway || isHome
                      ? 'border-amber-400/60 bg-[var(--bg-elevated)]'
                      : 'border-slate-800 bg-[var(--bg-base)]/65 hover:border-slate-700'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TeamBadge team={team} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{team.name}</div>
                      <div className="truncate text-[11px] text-slate-300">{team.stadium}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (team.id === homeTeamId) setHomeTeamId(awayTeamId);
                        setAwayTeamId(team.id);
                      }}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                        isAway
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      VIS
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (team.id === awayTeamId) setAwayTeamId(homeTeamId);
                        setHomeTeamId(team.id);
                      }}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                        isHome
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      LOC
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              onStartExhibition({
                awayTeamId,
                homeTeamId,
                mode,
                gameplayStyle: exhStyle,
                userSide,
                totalInnings: exhInnings,
                pitcherIndices: { away: awayPitcherIdx, home: homePitcherIdx },
              })
            }
            className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3.5 text-base font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300"
          >
            <Play className="h-5 w-5 fill-current" /> ¡Cantar Play Ball!
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- TEMPORADA: CONTINUAR O NUEVA -------------------- */
  if (view === 'season-choice' && existingSeason && existingUserTeam && existingUserStanding) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-lg flex-col justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <button
            type="button"
            onClick={() => setView('arcade')}
            className="mb-4 flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Inicio
          </button>

          <h2 className="font-display text-3xl text-emerald-300">Temporada LMP</h2>
          <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-950/30 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
              <span>Temporada Guardada</span>
              <span className="font-mono-stats">
                {existingUserStanding.w}G - {existingUserStanding.l}P
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <TeamBadge team={existingUserTeam} size="md" />
              <div>
                <div className="font-bold text-white">{existingUserTeam.name}</div>
                <div className="text-xs text-slate-300">
                  {existingSeason.phase === 'regular'
                    ? `Jornada ${existingSeason.currentRound} de ${existingSeason.scheduleLength}`
                    : existingSeason.phase === 'semifinals'
                      ? 'Playoffs: Semifinales'
                      : existingSeason.phase === 'final'
                        ? 'Playoffs: Serie Final'
                        : 'Temporada Completada'}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onContinueSeason}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-300"
            >
              <Play className="h-4 w-4 fill-current" /> Continuar Temporada
            </button>
            <button
              type="button"
              onClick={() => setView('season-step1')}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-[var(--bg-elevated)] py-3 text-xs font-bold text-slate-200 transition hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" /> Iniciar Nueva Temporada
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------- TEMPORADA PASO 1: ELEGIR FRANQUICIA -------------------- */
  if (view === 'season-step1') {
    return (
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView(existingSeason ? 'season-choice' : 'arcade')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Atrás
            </button>
            <span className="text-xs font-bold text-emerald-300">Temporada • Paso 1 de 2</span>
          </div>

          <h2 className="font-display text-3xl text-white">Elige tu Franquicia LMP</h2>
          <p className="mt-1 text-xs text-slate-300">
            Acumula estadísticas de bateo y pitcheo durante toda la campaña rumbo a los Playoffs.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {LMP_TEAMS.map((team) => {
              const selected = team.id === seasonTeamId;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSeasonTeamId(team.id)}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition ${
                    selected
                      ? 'border-emerald-400 bg-emerald-400/15 ring-1 ring-emerald-400'
                      : 'border-slate-800 bg-[var(--bg-base)]/65 hover:border-slate-700'
                  }`}
                >
                  <TeamBadge team={team} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-white">{team.name}</div>
                    <div className="truncate text-[11px] text-slate-300">{team.stadium}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setView('season-step2')}
            className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-300"
          >
            Siguiente: Formato de Temporada <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- TEMPORADA PASO 2: FORMATO -------------------- */
  if (view === 'season-step2') {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-xl flex-col justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('season-step1')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Atrás
            </button>
            <span className="text-xs font-bold text-emerald-300">Temporada • Paso 2 de 2</span>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 p-3">
            <TeamBadge team={seasonTeam} size="md" />
            <div>
              <div className="text-[11px] font-bold text-emerald-300 uppercase">Tu Franquicia</div>
              <div className="text-sm font-bold text-white">{seasonTeam.name}</div>
            </div>
          </div>

          <div className="mt-5">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Calendario de Rol Regular
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScheduleLength(9)}
                className={`cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                  scheduleLength === 9
                    ? 'border-emerald-400 bg-emerald-400/15 text-emerald-100'
                    : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <Calendar className="h-4 w-4 text-emerald-300" /> 9 Juegos
                </div>
                <div className="mt-0.5 text-xs text-slate-300">1 vuelta todos vs todos</div>
              </button>
              <button
                type="button"
                onClick={() => setScheduleLength(18)}
                className={`cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                  scheduleLength === 18
                    ? 'border-emerald-400 bg-emerald-400/15 text-emerald-100'
                    : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <Calendar className="h-4 w-4 text-emerald-300" /> 18 Juegos
                </div>
                <div className="mt-0.5 text-xs text-slate-300">Ida y vuelta completa</div>
              </button>
            </div>
          </div>

          <div className="mt-5">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Estilo de Gameplay
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSeasonStyle('show')}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                  seasonStyle === 'show'
                    ? 'border-amber-400 bg-amber-400/15 text-white'
                    : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300'
                }`}
              >
                <div className="text-xs font-extrabold text-amber-300">MLB The Show</div>
                <div className="text-[11px] text-slate-300">Interactivo pitcheo/bateo</div>
              </button>
              <button
                type="button"
                onClick={() => setSeasonStyle('dice')}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                  seasonStyle === 'dice'
                    ? 'border-sky-400 bg-sky-400/15 text-white'
                    : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300'
                }`}
              >
                <div className="text-xs font-extrabold text-sky-300">Clásico 2d6</div>
                <div className="text-[11px] text-slate-300">Dados y tabla de 21</div>
              </button>
            </div>
          </div>

          <div className="mt-5">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Entradas por Juego
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {([3, 5, 9] as const).map((inn) => (
                <button
                  key={inn}
                  type="button"
                  onClick={() => setSeasonInnings(inn)}
                  className={`cursor-pointer rounded-xl border py-2.5 text-xs font-bold transition ${
                    seasonInnings === inn
                      ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200'
                      : 'border-slate-700 bg-[var(--bg-base)]/70 text-slate-300'
                  }`}
                >
                  {inn} Entradas
                </button>
              ))}
            </div>
          </div>

          {existingSeason && (
            <p className="mt-4 rounded-xl border border-amber-400/35 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
              Nota: Al iniciar esta nueva temporada se reemplazará la temporada guardada anteriormente.
            </p>
          )}

          <button
            type="button"
            onClick={() =>
              onStartNewSeason({
                userTeamId: seasonTeamId,
                scheduleLength,
                totalInnings: seasonInnings,
                gameplayStyle: seasonStyle,
              })
            }
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-300"
          >
            <Trophy className="h-4 w-4" /> Iniciar Temporada LMP
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- VISTA OPCIONES (SIN TARJETAS ANIDADAS) -------------------- */
  if (view === 'options') {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-2xl flex-col justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('arcade')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Inicio
            </button>
            <span className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Configuración
            </span>
          </div>

          <h2 className="font-display text-3xl text-white">Opciones del Juego</h2>

          <div className="mt-4 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[var(--bg-base)]/75">
            {/* Música de Órgano */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Music className="h-5 w-5 shrink-0 text-emerald-300" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Música de Órgano LMP</div>
                  <div className="text-xs text-slate-300">
                    Melodías clásicas de estadio entre turnos y entradas
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMusic}
                className={`shrink-0 cursor-pointer rounded-xl px-4 py-1.5 text-xs font-extrabold transition ${
                  musicEnabled
                    ? 'bg-emerald-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-800 text-slate-200'
                }`}
              >
                {musicEnabled ? 'ACTIVADA' : 'APAGADA'}
              </button>
            </div>

            {/* Efectos y Afición */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {soundEnabled ? (
                  <Volume2 className="h-5 w-5 shrink-0 text-amber-300" />
                ) : (
                  <VolumeX className="h-5 w-5 shrink-0 text-slate-400" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Efectos de Estadio y Afición</div>
                  <div className="text-xs text-slate-300">
                    Sonido de dados, batazos, ponches y rugido de las gradas
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                className={`shrink-0 cursor-pointer rounded-xl px-4 py-1.5 text-xs font-extrabold transition ${
                  soundEnabled
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-800 text-slate-200'
                }`}
              >
                {soundEnabled ? 'ACTIVADO' : 'APAGADO'}
              </button>
            </div>

            {/* Pregones de Vendedores */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Megaphone className="h-5 w-5 shrink-0 text-sky-300" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Pregones de Vendedores</div>
                  <div className="text-xs text-slate-300">
                    Avisos ambientales de hot dogs, soda y botanas en las gradas
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleVendors}
                className={`shrink-0 cursor-pointer rounded-xl px-4 py-1.5 text-xs font-extrabold transition ${
                  vendorsEnabled
                    ? 'bg-sky-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-800 text-slate-200'
                }`}
              >
                {vendorsEnabled ? 'ACTIVADOS' : 'APAGADOS'}
              </button>
            </div>

            {/* Velocidad de IA */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white">Ritmo de Turnos de la IA</div>
                <div className="text-xs text-slate-300">
                  Velocidad al tirar dados cuando batea la computadora
                </div>
              </div>
              <div className="flex shrink-0 gap-1 rounded-xl border border-slate-700 bg-[var(--bg-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeAiSpeed('normal')}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                    aiSpeed === 'normal' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => onChangeAiSpeed('fast')}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold ${
                    aiSpeed === 'fast' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Rápido
                </button>
              </div>
            </div>

            {/* Tabla 21 de referencia rápida */}
            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-white">
                  <Table2 className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="truncate">Tabla Oficial (21 Combinaciones)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDiceRef((v) => !v)}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-amber-200 hover:bg-slate-800"
                >
                  {showDiceRef ? 'Ocultar' : 'Ver Tabla'}
                </button>
              </div>
              {showDiceRef && (
                <div className="mt-3">
                  <DiceTablePanel activeKey={null} bare />
                </div>
              )}
            </div>

            {/* Borrar datos guardados */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-950/20 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-rose-200">Datos Locales Guardados</div>
                <div className="text-xs text-slate-300">
                  Borra el partido pausado y la temporada en curso
                </div>
              </div>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-900/60"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Reiniciar Datos
                </button>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="cursor-pointer rounded-xl border border-slate-700 bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmClear(false);
                    }}
                    className="cursor-pointer rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-rose-400"
                  >
                    Confirmar Borrado
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------- VISTA REGLAS Y TABLA 21 -------------------- */
  return (
    <div className="mx-auto max-w-3xl px-3 py-4 sm:px-4 sm:py-6">
      <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('arcade')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Inicio
          </button>
          <span className="text-xs font-bold text-amber-300">Reglamento Oficial 2d6</span>
        </div>

        <h2 className="font-display text-3xl text-white">Reglas del Tablero y Tabla 21</h2>
        <p className="mt-1 max-w-[65ch] text-xs leading-relaxed text-slate-300">
          Cada turno al bat se resuelve lanzando dos dados de seis caras (2d6) sin importar el orden
          (por ejemplo, 2-5 equivale a 5-2) contra las 21 combinaciones clásicas.
        </p>

        <div className="mt-4">
          <DiceTablePanel activeKey={null} bare />
        </div>

        <div className="mt-5 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[var(--bg-base)]/80 text-xs leading-relaxed text-slate-300">
          <div className="px-4 py-3">
            <strong className="text-amber-300">Doble Play Condicional (2-2):</strong> Con corredor en
            1ª base y menos de 2 outs, elimina al corredor de 1ª y al bateador (2 outs; si había 0
            outs anota 3ª sin RBI y 2ª pasa a 3ª). Sin corredor en 1ª o con 2 outs, cuenta como
            Ground Out (1 out).
          </div>
          <div className="px-4 py-3">
            <strong className="text-amber-300">Fly de Sacrificio Condicional (5-6):</strong> Con
            corredor en 3ª base y menos de 2 outs, anota la carrera con 1 RBI sin sumar turno oficial
            (AB). En otro caso cuenta como Fly Out normal.
          </div>
          <div className="px-4 py-3">
            <strong className="text-amber-300">Base por Bolas y Hits:</strong> En Base por Bolas
            (1-4, 3-3, 4-4) solo avanzan corredores forzados. En Sencillo avanzan 1 base, en Doble 2
            bases, en Triple todos anotan y el bateador queda en 3ª, y en Home Run (1-1, 6-6) limpia
            las bases.
          </div>
          <div className="px-4 py-3">
            <strong className="text-amber-300">Walk-Off, X y Extra Innings:</strong> Si el local ya
            gana tras la parte alta de la última entrada, concluye con <code className="font-mono-stats text-amber-200">X</code>. Si el local toma ventaja en
            la baja final gana por Walk-Off; si hay empate, continúan entradas extras hasta definir
            ganador.
          </div>
        </div>
      </div>
    </div>
  );
}
