export type OutcomeCode =
  | 'HR'
  | '3B'
  | '2B'
  | '1B'
  | 'BB'
  | 'SO'
  | 'GO'
  | 'FO'
  | 'PO'
  | 'DP'
  | 'SF';

export type OutcomeCategory = 'hr' | 'hit' | 'walk' | 'out';

export interface DiceOutcomeEntry {
  key: string;
  d1: number;
  d2: number;
  code: OutcomeCode;
  label: string;
  shortLabel: string;
  category: OutcomeCategory;
  column: 0 | 1 | 2;
}

export type Position = 'C' | '1B' | '2B' | '3B' | 'SS' | 'LF' | 'CF' | 'RF' | 'DH';

export type GameplayStyle = 'show' | 'dice';
export type PitchType = '4SFB' | 'SL' | 'CB' | 'CH';
export type SwingType = 'normal' | 'contact' | 'power' | 'bunt';

export interface BatterRatings {
  contact: number; // 45-99: tamaño de PCI
  power: number;   // 45-99: Exit Velocity y HR
  vision: number;  // 45-99: tolerancia de timing y fouls
  speed: number;   // 45-99: robo de bases y hits de cuadro
}

export interface PitcherRatings {
  velocity: number; // 45-99: MPH base
  control: number;  // 45-99: ancho de zona verde en medidor y precisión
  break: number;    // 45-99: quiebre de lanzamientos secundarios
  stamina: number;  // 45-99: resistencia al cansancio
}

export interface Batter {
  id: string;
  name: string;
  number: number;
  position: Position;
  bats: 'R' | 'L' | 'S';
  ratings?: BatterRatings;
}

export interface Pitcher {
  id: string;
  name: string;
  number: number;
  throws: 'R' | 'L';
  role: 'Abridor 1' | 'Abridor 2' | 'Abridor 3';
  ratings?: PitcherRatings;
  pitches?: PitchType[];
}

export type EmblemKind =
  | 'orange'
  | 'tomato'
  | 'archer'
  | 'deer'
  | 'horse'
  | 'cane'
  | 'eagle'
  | 'cotton'
  | 'jaguar'
  | 'tribe';

export interface Team {
  id: string;
  name: string;
  shortName: string;
  city: string;
  stadium: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  emblem: EmblemKind;
  lineup: Batter[];
  pitchers: Pitcher[];
}

export interface RunnerOnBase {
  playerId: string;
  playerName: string;
  playerNumber: number;
}

export interface BasesState {
  first: RunnerOnBase | null;
  second: RunnerOnBase | null;
  third: RunnerOnBase | null;
}

export interface BatterStats {
  playerId: string;
  teamId: string;
  g: number;
  ab: number;
  r: number;
  h: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  so: number;
  sf: number;
}

export interface PitcherStats {
  playerId: string;
  teamId: string;
  g: number;
  w: number;
  l: number;
  outsRecorded: number;
  h: number;
  r: number;
  bb: number;
  so: number;
  hr: number;
}

export type HalfInning = 'top' | 'bottom';
export type GameMode = 'ai' | 'hotseat';
export type AiSpeed = 'normal' | 'fast';

export interface PitchFeedback {
  pitchType: PitchType;
  pitchName: string;
  mph: number;
  targetX: number;
  targetY: number;
  finalX: number;
  finalY: number;
  pciX: number | null;
  pciY: number | null;
  swingType: SwingType | null;
  timingLabel: string;
  contactQuality: string;
  exitVelo: number | null;
  launchAngle: number | null;
  distanceFt: number | null;
  isStrike: boolean;
  resultLabel: string;
}

export interface BallLanding {
  x: number;
  y: number;
  code: OutcomeCode;
}

export interface PlayLogEntry {
  id: string;
  inning: number;
  half: HalfInning;
  battingTeamId: string;
  batterId: string;
  batterName: string;
  batterNumber: number;
  pitcherId: string;
  pitcherName: string;
  d1: number;
  d2: number;
  outcome: DiceOutcomeEntry;
  effectiveCode: OutcomeCode;
  runsScored: number;
  rbi: number;
  outsAfter: number;
  description: string;
  isWalkOff: boolean;
  previousBases?: BasesState;
  scorers?: RunnerOnBase[];
}

export interface TeamGameSlice {
  teamId: string;
  pitcherId: string;
  usedPitcherIds?: string[];
  batterIndex: number;
  runs: number;
  hits: number;
  errors: number;
  inningScores: number[];
}

export interface GameState {
  id: string;
  seasonGameId?: string | null;
  playSeq?: number;
  mode: GameMode;
  gameplayStyle?: GameplayStyle;
  userSide: 'away' | 'home';
  totalInnings: 3 | 5 | 9;
  inning: number;
  half: HalfInning;
  outs: number;
  balls: number;
  strikes: number;
  pitchCount: { away: number; home: number };
  pitcherStamina: { away: number; home: number };
  lastPitchFeedback: PitchFeedback | null;
  lastBallLanding: BallLanding | null;
  bases: BasesState;
  away: TeamGameSlice;
  home: TeamGameSlice;
  batterStats: Record<string, BatterStats>;
  pitcherStats: Record<string, PitcherStats>;
  playLog: PlayLogEntry[];
  lastPlay: PlayLogEntry | null;
  isFinished: boolean;
  winnerSide: 'away' | 'home' | null;
  isWalkOff: boolean;
}

export interface StandingRow {
  teamId: string;
  w: number;
  l: number;
  rs: number;
  ra: number;
  streak: number; // positive for W streak, negative for L streak
}

export interface ScheduledGame {
  id: string;
  round: number;
  awayTeamId: string;
  homeTeamId: string;
  awayRuns?: number;
  homeRuns?: number;
  awayHits?: number;
  homeHits?: number;
  winnerTeamId?: string;
  played: boolean;
  isUserGame: boolean;
}

export interface PlayoffSeries {
  id: string;
  stage: 'semifinal' | 'final';
  label: string;
  higherSeedId: string;
  lowerSeedId: string;
  higherSeedWins: number;
  lowerSeedWins: number;
  winsNeeded: number;
  games: ScheduledGame[];
  winnerId: string | null;
}

export type SeasonPhase = 'regular' | 'semifinals' | 'final' | 'champion';

export interface SeasonState {
  id: string;
  createdAt: string;
  userTeamId: string;
  scheduleLength: 9 | 18;
  totalInnings: 3 | 5 | 9;
  gameplayStyle?: GameplayStyle;
  currentRound: number;
  phase: SeasonPhase;
  standings: Record<string, StandingRow>;
  schedule: ScheduledGame[];
  semifinals: PlayoffSeries[];
  finalSeries: PlayoffSeries | null;
  championTeamId: string | null;
  batterStats: Record<string, BatterStats>;
  pitcherStats: Record<string, PitcherStats>;
}
