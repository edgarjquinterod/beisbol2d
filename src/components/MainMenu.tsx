import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Flame,
  Layers,
  Megaphone,
  Music,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Swords,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { getTeamById, LEAGUE_TEAMS } from '../data/leagueTeams';
import type { AiSpeed, GameMode, GameplayStyle, SeasonState } from '../types/baseball';
import { getAppVersionLabel } from '../utils/version';
import { CardDeckGuidePanel } from './CardDeckGuidePanel';
import { TeamBadge } from './TeamBadge';

type MenuView =
  | 'arcade'
  | 'cards-hub'
  | 'show-hub'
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
  activeGameStyle?: GameplayStyle;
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
  activeGameStyle,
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
  const [selectedStyle, setSelectedStyle] = useState<GameplayStyle>('cards');

  // Estado del wizard de Exhibición
  const [mode, setMode] = useState<GameMode>('ai');
  const [awayTeamId, setAwayTeamId] = useState<string>('tac');
  const [homeTeamId, setHomeTeamId] = useState<string>('cac');
  const [awayPitcherIdx, setAwayPitcherIdx] = useState<number>(0);
  const [homePitcherIdx, setHomePitcherIdx] = useState<number>(0);
  const [userSide, setUserSide] = useState<'away' | 'home'>('home');
  const [exhInnings, setExhInnings] = useState<3 | 5 | 9>(9);

  // Estado del wizard de Temporada
  const [seasonTeamId, setSeasonTeamId] = useState<string>('tac');
  const [scheduleLength, setScheduleLength] = useState<9 | 18>(9);
  const [seasonInnings, setSeasonInnings] = useState<3 | 5 | 9>(9);

  // Estado de Opciones
  const [showDeckRef, setShowDeckRef] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const awayTeam = getTeamById(awayTeamId);
  const homeTeam = getTeamById(homeTeamId);
  const seasonTeam = getTeamById(seasonTeamId);

  const existingUserStanding = existingSeason
    ? existingSeason.standings[existingSeason.userTeamId]
    : null;
  const existingUserTeam = existingSeason ? getTeamById(existingSeason.userTeamId) : null;
  const backHubView: MenuView = selectedStyle === 'cards' ? 'cards-hub' : 'show-hub';

  /* -------------------- VISTA 1: PORTADA PRINCIPAL -------------------- */
  if (view === 'arcade') {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-2xl flex-col items-center justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="w-full rounded-3xl border border-amber-400/25 bg-[var(--bg-surface)] p-4 text-center shadow-2xl sm:p-9">
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-0.5 text-[11px] font-extrabold tracking-widest text-amber-300 uppercase">
            Liga del Barrio • 10 Clubes Originales
          </div>
          <h1 className="font-display text-5xl tracking-wider text-white sm:text-6xl">
            BÉISBOL DE <span className="text-amber-400">BARRIO</span>
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-300">
            Elige cómo saltar al diamante: estrategia caricaturesca con cartas y Jokers o duelo
            interactivo estilo The Show.
          </p>

          {hasActiveGame && (
            <button
              type="button"
              onClick={onResumeActiveGame}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-emerald-300/60 bg-emerald-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-300 active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-current" />
              Continuar Partido Pausado (
              {activeGameStyle === 'show' ? 'Modo The Show' : 'Modo Cartas'})
            </button>
          )}

          {/* Dos Entradas Principales Separadas */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setSelectedStyle('cards');
                setView('cards-hub');
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border-2 border-amber-300/70 bg-gradient-to-br from-amber-400 to-orange-400 p-5 text-left text-slate-950 shadow-xl transition hover:-translate-y-0.5 hover:from-amber-300 hover:to-orange-300 active:scale-[0.99]"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/15">
                    <Layers className="h-6 w-6" />
                  </span>
                  <span className="rounded-full bg-slate-950 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-amber-300 uppercase">
                    Tablero
                  </span>
                </div>
                <div className="font-display text-3xl leading-none tracking-wider">Modo Cartas</div>
                <p className="mt-1.5 text-xs font-bold text-slate-900">
                  Mazo de 56 jugadas, 8 Jokers chuscos y mano de 3 cartas tácticas.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-black uppercase">
                Entrar al Tablero <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedStyle('show');
                setView('show-hub');
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border-2 border-sky-400/50 bg-gradient-to-br from-sky-950/90 to-slate-900 p-5 text-left text-white shadow-xl transition hover:-translate-y-0.5 hover:border-sky-300 active:scale-[0.99]"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-400/20 text-sky-300">
                    <Flame className="h-6 w-6" />
                  </span>
                  <span className="rounded-full bg-sky-400/20 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-sky-200 uppercase">
                    Acción 2.5D
                  </span>
                </div>
                <div className="font-display text-3xl leading-none tracking-wider text-sky-200">
                  Modo The Show
                </div>
                <p className="mt-1.5 text-xs text-slate-300">
                  PCI, timing al bat, medidor de pitcheo y fildeo en vivo con ratón o mando.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-black text-sky-300 uppercase">
                Saltar al Campo <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              setView('options');
            }}
            className="group mt-3 flex w-full cursor-pointer items-center justify-between rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 px-5 py-3.5 text-left text-white transition hover:border-slate-500 hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <Settings className="h-5 w-5 text-sky-300" />
              <div>
                <div className="font-display text-xl leading-none tracking-wider">Opciones</div>
                <div className="mt-0.5 text-xs text-slate-300">
                  Órgano de estadio, afición, vendedores, ritmo IA y datos guardados
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1" />
          </button>

          <div className="mt-5 flex justify-center">
            <span className="font-mono-stats rounded-full border border-slate-700/80 bg-[var(--bg-base)]/80 px-3 py-1 text-[11px] font-semibold text-slate-400">
              {getAppVersionLabel()}
            </span>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------- SUB-HUB: MODO CARTAS / MODO THE SHOW -------------------- */
  if (view === 'cards-hub' || view === 'show-hub') {
    const isCards = view === 'cards-hub';
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-52px)] max-w-xl flex-col justify-center px-3 py-4 sm:px-4 sm:py-8">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('arcade')}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Portada
            </button>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                isCards ? 'bg-amber-400/20 text-amber-300' : 'bg-sky-400/20 text-sky-300'
              }`}
            >
              {isCards ? 'Modo Cartas' : 'Modo The Show'}
            </span>
          </div>

          <h2 className="font-display text-4xl text-white">
            {isCards ? 'Modo Cartas del Barrio' : 'Modo MLB The Show'}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {isCards
              ? 'Voltea jugadas del mazo de 56 cartas, lanza tácticas antes del turno y ríete con los 8 Jokers.'
              : 'Controla pitcheo, zona de strike, timing de swing y fildeo en vivo en el estadio.'}
          </p>

          <div className="mt-5 flex flex-col gap-3">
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
                    Partido rápido 1P vs IA o 2 Jugadores Local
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
                    Temporada Liga del Barrio
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    {existingSeason && existingUserTeam && existingUserStanding
                      ? `En curso: ${existingUserTeam.shortName} (${existingUserStanding.w}G-${existingUserStanding.l}P)`
                      : 'Liga de 10 equipos, líderes y Playoffs'}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-emerald-400 transition group-hover:translate-x-1" />
            </button>

            {isCards && (
              <button
                type="button"
                onClick={() => setView('rules')}
                className="group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 px-5 py-3.5 text-left text-white transition hover:border-amber-400/50 hover:bg-[var(--bg-elevated)] active:scale-[0.99]"
              >
                <div className="flex items-center gap-3.5">
                  <BookOpen className="h-5 w-5 text-amber-300" />
                  <div>
                    <div className="font-display text-xl leading-none tracking-wider">
                      Reglas y Catálogo de Cartas
                    </div>
                    <div className="mt-0.5 text-xs text-slate-300">
                      Mazo de 56 cartas, los 8 Jokers chuscos y las 8 cartas tácticas
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1" />
              </button>
            )}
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
              onClick={() => setView(backHubView)}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Atrás
            </button>
            <span className="text-xs font-bold text-amber-300">
              {selectedStyle === 'cards' ? 'Cartas' : 'The Show'} • Paso 1 de 2
            </span>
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
                Enfréntate a la máquina en el diamante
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
            <span className="text-xs font-bold text-amber-300">
              {selectedStyle === 'cards' ? 'Cartas' : 'The Show'} • Paso 2 de 2
            </span>
          </div>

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

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LEAGUE_TEAMS.map((team) => {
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
                gameplayStyle: selectedStyle,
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
            onClick={() => setView(backHubView)}
            className="mb-4 flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Atrás
          </button>

          <h2 className="font-display text-3xl text-emerald-300">Temporada Liga del Barrio</h2>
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

  /* -------------------- TEMPORADA PASO 1: ELEGIR CLUB -------------------- */
  if (view === 'season-step1') {
    return (
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-4 sm:py-6">
        <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView(existingSeason ? 'season-choice' : backHubView)}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Atrás
            </button>
            <span className="text-xs font-bold text-emerald-300">Temporada • Paso 1 de 2</span>
          </div>

          <h2 className="font-display text-3xl text-white">Elige tu Club del Barrio</h2>
          <p className="mt-1 text-xs text-slate-300">
            Acumula estadísticas de bateo y pitcheo durante toda la campaña rumbo a los Playoffs.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {LEAGUE_TEAMS.map((team) => {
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
            <span className="text-xs font-bold text-emerald-300">
              {selectedStyle === 'cards' ? 'Cartas' : 'The Show'} • Paso 2 de 2
            </span>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-700 bg-[var(--bg-base)]/80 p-3">
            <TeamBadge team={seasonTeam} size="md" />
            <div>
              <div className="text-[11px] font-bold text-emerald-300 uppercase">Tu Club</div>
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
                gameplayStyle: selectedStyle,
              })
            }
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-300"
          >
            <Trophy className="h-4 w-4" /> Iniciar Temporada ({selectedStyle === 'cards' ? 'Cartas' : 'The Show'})
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- VISTA OPCIONES -------------------- */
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
              <ArrowLeft className="h-3.5 w-3.5" /> Portada
            </button>
            <span className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Configuración
            </span>
          </div>

          <h2 className="font-display text-3xl text-white">Opciones del Juego</h2>

          <div className="mt-4 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[var(--bg-base)]/75">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Music className="h-5 w-5 shrink-0 text-emerald-300" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Música de Órgano de Estadio</div>
                  <div className="text-xs text-slate-300">
                    Melodías clásicas entre turnos y cambios de entrada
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

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {soundEnabled ? (
                  <Volume2 className="h-5 w-5 shrink-0 text-amber-300" />
                ) : (
                  <VolumeX className="h-5 w-5 shrink-0 text-slate-400" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Efectos y Afición</div>
                  <div className="text-xs text-slate-300">
                    Sonido de cartas, Jokers, batazos, ponches y rugido de gradas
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

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white">Ritmo de Auto-IA</div>
                <div className="text-xs text-slate-300">
                  Velocidad cuando activas el avance automático de la máquina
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

            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-white">
                  <Layers className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="truncate">Catálogo de Cartas, Jokers y Tácticas</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeckRef((v) => !v)}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-amber-200 hover:bg-slate-800"
                >
                  {showDeckRef ? 'Ocultar' : 'Ver Mazo'}
                </button>
              </div>
              {showDeckRef && (
                <div className="mt-3">
                  <CardDeckGuidePanel bare />
                </div>
              )}
            </div>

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

  /* -------------------- VISTA REGLAS Y CATÁLOGO DE CARTAS -------------------- */
  return (
    <div className="mx-auto max-w-3xl px-3 py-4 sm:px-4 sm:py-6">
      <div className="rounded-3xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('cards-hub')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[var(--bg-base)] px-3 py-1.5 text-xs font-bold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Modo Cartas
          </button>
          <span className="text-xs font-bold text-amber-300">Reglamento Oficial de Cartas</span>
        </div>

        <h2 className="font-display text-3xl text-white">Reglas del Tablero y Mazo 56</h2>
        <p className="mt-1 max-w-[65ch] text-xs leading-relaxed text-slate-300">
          Cada turno al bat se resuelve sacando 1 carta del mazo compartido de 56 cartas (con
          rebaraje automático al agotarse). Antes de voltear, ambos managers pueden armar cartas
          tácticas de su mano de 3.
        </p>

        <div className="mt-4">
          <CardDeckGuidePanel bare />
        </div>

        <div className="mt-5 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[var(--bg-base)]/80 text-xs leading-relaxed text-slate-300">
          <div className="px-4 py-3">
            <strong className="text-amber-300">Mano de 3 Cartas Tácticas:</strong> Comienzas con 3
            cartas (Ataque/Defensa) y recargas +1 al inicio de cada media entrada (máximo 3). Se
            juegan antes de voltear la carta del mazo.
          </div>
          <div className="px-4 py-3">
            <strong className="text-amber-300">Ratings Situacionales y Fatiga:</strong> La
            velocidad define el éxito en Robo de Base y Toques sorpresa; el poder ≥80 potencia
            Swing Clutch; y si la energía del lanzador baja de 30%, 30% de outs fáciles pueden caer
            de sencillo.
          </div>
          <div className="px-4 py-3">
            <strong className="text-amber-300">Walk-Off, X y Extra Innings:</strong> Si el local ya
            gana tras la parte alta de la última entrada, concluye con{' '}
            <code className="font-mono-stats text-amber-200">X</code>. Si toma ventaja en la baja
            final gana por Walk-Off; si hay empate continúan entradas extras.
          </div>
        </div>
      </div>
    </div>
  );
}
