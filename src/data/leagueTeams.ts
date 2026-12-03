import type {
  Batter,
  BatterRatings,
  Pitcher,
  PitcherRatings,
  PitchType,
  Team,
} from '../types/baseball';

const RAW_LEAGUE_TEAMS: Team[] = [
  {
    id: 'tac',
    name: 'Tacos Bravos',
    shortName: 'TAC',
    city: 'Barrio del Trompo',
    stadium: 'Parque El Pastor',
    primaryColor: '#F97316',
    secondaryColor: '#111827',
    accentColor: '#FDBA74',
    emblem: 'taco',
    lineup: [
      { id: 'tac-b1', name: 'Mateo "Salsa" Robles', number: 7, position: 'CF', bats: 'L' },
      { id: 'tac-b2', name: 'Carlos Montiel', number: 12, position: 'SS', bats: 'R' },
      { id: 'tac-b3', name: 'Diego Coronado', number: 24, position: '1B', bats: 'L' },
      { id: 'tac-b4', name: 'Rafael "Trompo" Salcido', number: 44, position: 'DH', bats: 'R' },
      { id: 'tac-b5', name: 'Andrés Bojórquez', number: 18, position: 'RF', bats: 'R' },
      { id: 'tac-b6', name: 'Luis Á. Durazo', number: 9, position: '3B', bats: 'R' },
      { id: 'tac-b7', name: 'Sebastián Terán', number: 27, position: 'C', bats: 'R' },
      { id: 'tac-b8', name: 'Héctor Grijalva', number: 15, position: 'LF', bats: 'S' },
      { id: 'tac-b9', name: 'Emilio Valenzuela', number: 4, position: '2B', bats: 'L' },
    ],
    pitchers: [
      { id: 'tac-p1', name: 'Rodrigo Encinas', number: 34, throws: 'L', role: 'Abridor 1' },
      { id: 'tac-p2', name: 'Víctor Mendívil', number: 52, throws: 'R', role: 'Abridor 2' },
      { id: 'tac-p3', name: 'Bruno Gastélum', number: 21, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'cac',
    name: 'Cactus Relámpago',
    shortName: 'CAC',
    city: 'Valle del Nopal',
    stadium: 'Campo Espina Dorada',
    primaryColor: '#15803D',
    secondaryColor: '#052E16',
    accentColor: '#FDE047',
    emblem: 'cactus',
    lineup: [
      { id: 'cac-b1', name: 'Yael Cárdenas', number: 5, position: 'CF', bats: 'L' },
      { id: 'cac-b2', name: 'Bruno Sepúlveda', number: 11, position: 'SS', bats: 'R' },
      { id: 'cac-b3', name: 'Guillermo Ruiz', number: 31, position: '3B', bats: 'R' },
      { id: 'cac-b4', name: 'Orlando "Nopal" Rojo', number: 45, position: '1B', bats: 'L' },
      { id: 'cac-b5', name: 'Ezequiel Galaviz', number: 27, position: 'DH', bats: 'R' },
      { id: 'cac-b6', name: 'David Heredia', number: 18, position: 'LF', bats: 'R' },
      { id: 'cac-b7', name: 'Isaac Mondragón', number: 34, position: 'C', bats: 'R' },
      { id: 'cac-b8', name: 'Néstor Espinoza', number: 14, position: 'RF', bats: 'L' },
      { id: 'cac-b9', name: 'Alan Fierro', number: 3, position: '2B', bats: 'S' },
    ],
    pitchers: [
      { id: 'cac-p1', name: 'Rubén Balderrama', number: 48, throws: 'R', role: 'Abridor 1' },
      { id: 'cac-p2', name: 'Félix Apodaca', number: 37, throws: 'L', role: 'Abridor 2' },
      { id: 'cac-p3', name: 'Javier Urías', number: 59, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'tib',
    name: 'Tiburones del Puerto',
    shortName: 'TIB',
    city: 'Bahía Espuma',
    stadium: 'Muelle del Jonrón',
    primaryColor: '#0284C7',
    secondaryColor: '#0F172A',
    accentColor: '#7DD3FC',
    emblem: 'shark',
    lineup: [
      { id: 'tib-b1', name: 'Iker Plasencia', number: 8, position: 'CF', bats: 'R' },
      { id: 'tib-b2', name: 'Alonso Lomelí', number: 4, position: '2B', bats: 'L' },
      { id: 'tib-b3', name: 'Ernesto Solórzano', number: 26, position: '1B', bats: 'L' },
      { id: 'tib-b4', name: 'Darío "Aleta" Villaseñor', number: 50, position: 'DH', bats: 'R' },
      { id: 'tib-b5', name: 'Joaquín Aceves', number: 15, position: '3B', bats: 'R' },
      { id: 'tib-b6', name: 'Horacio Magaña', number: 24, position: 'RF', bats: 'R' },
      { id: 'tib-b7', name: 'Gerardo Guzmán', number: 39, position: 'C', bats: 'S' },
      { id: 'tib-b8', name: 'Raúl Tejeda', number: 12, position: 'LF', bats: 'L' },
      { id: 'tib-b9', name: 'Camilo Covarrubias', number: 6, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'tib-p1', name: 'Aarón Castellanos', number: 40, throws: 'L', role: 'Abridor 1' },
      { id: 'tib-p2', name: 'Humberto Ocampo', number: 55, throws: 'R', role: 'Abridor 2' },
      { id: 'tib-p3', name: 'Salvador Iñiguez', number: 29, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'coy',
    name: 'Coyotes del Desierto',
    shortName: 'COY',
    city: 'Mesa Polvosa',
    stadium: 'Estadio Aullido',
    primaryColor: '#B91C1C',
    secondaryColor: '#18181B',
    accentColor: '#FCD34D',
    emblem: 'coyote',
    lineup: [
      { id: 'coy-b1', name: 'Ángel Cienfuegos', number: 7, position: 'CF', bats: 'S' },
      { id: 'coy-b2', name: 'Víctor Carrillo', number: 16, position: '2B', bats: 'R' },
      { id: 'coy-b3', name: 'Eduardo Meza', number: 23, position: '1B', bats: 'L' },
      { id: 'coy-b4', name: 'Ramón "Lobo" Alcaraz', number: 43, position: 'DH', bats: 'R' },
      { id: 'coy-b5', name: 'Héctor Murillo', number: 19, position: 'RF', bats: 'R' },
      { id: 'coy-b6', name: 'Simón Castañeda', number: 10, position: '3B', bats: 'L' },
      { id: 'coy-b7', name: 'Omar Tapia', number: 32, position: 'C', bats: 'R' },
      { id: 'coy-b8', name: 'Elías Rentería', number: 21, position: 'LF', bats: 'R' },
      { id: 'coy-b9', name: 'Lázaro Ponce', number: 4, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'coy-p1', name: 'Martín Salgado', number: 44, throws: 'R', role: 'Abridor 1' },
      { id: 'coy-p2', name: 'Cristian Rosas', number: 28, throws: 'L', role: 'Abridor 2' },
      { id: 'coy-p3', name: 'Jorge Noriega', number: 51, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'vol',
    name: 'Volcanes de Fuego',
    shortName: 'VOL',
    city: 'Loma Ceniza',
    stadium: 'Cráter Central',
    primaryColor: '#DC2626',
    secondaryColor: '#1E293B',
    accentColor: '#FB923C',
    emblem: 'volcano',
    lineup: [
      { id: 'vol-b1', name: 'Gael Tirado', number: 2, position: '2B', bats: 'L' },
      { id: 'vol-b2', name: 'Sergio Lizárraga', number: 13, position: 'CF', bats: 'R' },
      { id: 'vol-b3', name: 'Julián Peraza', number: 30, position: '1B', bats: 'L' },
      { id: 'vol-b4', name: 'Leonardo "Lava" Quintero', number: 42, position: 'DH', bats: 'R' },
      { id: 'vol-b5', name: 'Marcos Páez', number: 20, position: 'LF', bats: 'R' },
      { id: 'vol-b6', name: 'Pablo Burgueño', number: 16, position: '3B', bats: 'R' },
      { id: 'vol-b7', name: 'Xavier Bastidas', number: 35, position: 'C', bats: 'R' },
      { id: 'vol-b8', name: 'Saúl Navarro', number: 21, position: 'RF', bats: 'L' },
      { id: 'vol-b9', name: 'Tadeo Flores', number: 9, position: 'SS', bats: 'S' },
    ],
    pitchers: [
      { id: 'vol-p1', name: 'Benjamín Osako', number: 54, throws: 'R', role: 'Abridor 1' },
      { id: 'vol-p2', name: 'Arturo Loaiza', number: 32, throws: 'L', role: 'Abridor 2' },
      { id: 'vol-p3', name: 'Claudio Ríos', number: 47, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'chi',
    name: 'Chiles Picantes',
    shortName: 'CHI',
    city: 'Colonia Habanero',
    stadium: 'Diamante Scoville',
    primaryColor: '#7F1D1D',
    secondaryColor: '#111827',
    accentColor: '#4ADE80',
    emblem: 'chili',
    lineup: [
      { id: 'chi-b1', name: 'Jairo Beltrán', number: 3, position: 'CF', bats: 'S' },
      { id: 'chi-b2', name: 'Óscar Quiñónez', number: 14, position: '2B', bats: 'L' },
      { id: 'chi-b3', name: 'Esteban Félix', number: 33, position: '1B', bats: 'R' },
      { id: 'chi-b4', name: 'Mauricio "Chiltepín" Zazueta', number: 29, position: 'DH', bats: 'L' },
      { id: 'chi-b5', name: 'Gabriel Inzunza', number: 22, position: 'LF', bats: 'R' },
      { id: 'chi-b6', name: 'Adrián Cota', number: 11, position: '3B', bats: 'R' },
      { id: 'chi-b7', name: 'Noé Ceballos', number: 41, position: 'C', bats: 'R' },
      { id: 'chi-b8', name: 'Patricio Armenta', number: 8, position: 'RF', bats: 'L' },
      { id: 'chi-b9', name: 'Fabián Osuna', number: 6, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'chi-p1', name: 'Efraín Chávez', number: 45, throws: 'R', role: 'Abridor 1' },
      { id: 'chi-p2', name: 'Iván Leyva', number: 31, throws: 'L', role: 'Abridor 2' },
      { id: 'chi-p3', name: 'Daniel Verdugo', number: 58, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'hal',
    name: 'Halcones del Rayo',
    shortName: 'HAL',
    city: 'Cumbre Azul',
    stadium: 'Nido Eléctrico',
    primaryColor: '#1D4ED8',
    secondaryColor: '#0F172A',
    accentColor: '#FACC15',
    emblem: 'bolt',
    lineup: [
      { id: 'hal-b1', name: 'Kevin Bórquez', number: 1, position: 'CF', bats: 'L' },
      { id: 'hal-b2', name: 'Samuel Ibarra', number: 10, position: 'SS', bats: 'R' },
      { id: 'hal-b3', name: 'Tomás Castelo', number: 25, position: '3B', bats: 'R' },
      { id: 'hal-b4', name: 'César "Chispa" Orozco', number: 48, position: '1B', bats: 'L' },
      { id: 'hal-b5', name: 'Armando Lagarda', number: 19, position: 'DH', bats: 'R' },
      { id: 'hal-b6', name: 'Braulio Parra', number: 28, position: 'RF', bats: 'L' },
      { id: 'hal-b7', name: 'Nicolás Soto', number: 36, position: 'C', bats: 'R' },
      { id: 'hal-b8', name: 'Dante Valdés', number: 17, position: 'LF', bats: 'R' },
      { id: 'hal-b9', name: 'René Morales', number: 5, position: '2B', bats: 'S' },
    ],
    pitchers: [
      { id: 'hal-p1', name: 'Octavio Félix', number: 38, throws: 'R', role: 'Abridor 1' },
      { id: 'hal-p2', name: 'Miguel Esquer', number: 49, throws: 'L', role: 'Abridor 2' },
      { id: 'hal-p3', name: 'Ulises Campoy', number: 23, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'pir',
    name: 'Piratas del Malecón',
    shortName: 'PIR',
    city: 'Costa Brava',
    stadium: 'Fuerte Calavera',
    primaryColor: '#334155',
    secondaryColor: '#0F172A',
    accentColor: '#F87171',
    emblem: 'pirate',
    lineup: [
      { id: 'pir-b1', name: 'Lauro Peñuelas', number: 9, position: 'CF', bats: 'L' },
      { id: 'pir-b2', name: 'Fabián Sotelo', number: 12, position: 'SS', bats: 'R' },
      { id: 'pir-b3', name: 'Arturo Ahumada', number: 28, position: '1B', bats: 'L' },
      { id: 'pir-b4', name: 'Julio "Garfio" Cervantes', number: 47, position: 'DH', bats: 'R' },
      { id: 'pir-b5', name: 'Beto Luque', number: 17, position: 'LF', bats: 'R' },
      { id: 'pir-b6', name: 'Diego Báez', number: 15, position: '3B', bats: 'S' },
      { id: 'pir-b7', name: 'César Pineda', number: 30, position: 'C', bats: 'R' },
      { id: 'pir-b8', name: 'Mauricio Arredondo', number: 22, position: 'RF', bats: 'L' },
      { id: 'pir-b9', name: 'Iván Gámez', number: 2, position: '2B', bats: 'R' },
    ],
    pitchers: [
      { id: 'pir-p1', name: 'Daniel Bojórquez', number: 35, throws: 'L', role: 'Abridor 1' },
      { id: 'pir-p2', name: 'Pablo Figueroa', number: 53, throws: 'R', role: 'Abridor 2' },
      { id: 'pir-p3', name: 'Ramiro Valdez', number: 41, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'tor',
    name: 'Toros de la Plaza',
    shortName: 'TOR',
    city: 'Barrio Bravo',
    stadium: 'Arena del Bat',
    primaryColor: '#7C2D12',
    secondaryColor: '#1C1917',
    accentColor: '#FDBA74',
    emblem: 'bull',
    lineup: [
      { id: 'tor-b1', name: 'Damián Ocegueda', number: 1, position: 'CF', bats: 'S' },
      { id: 'tor-b2', name: 'Axel Partida', number: 14, position: '2B', bats: 'L' },
      { id: 'tor-b3', name: 'Santiago Munguía', number: 25, position: '3B', bats: 'R' },
      { id: 'tor-b4', name: 'Lorenzo "Cuerno" Bernal', number: 46, position: '1B', bats: 'L' },
      { id: 'tor-b5', name: 'Matías Coronado', number: 33, position: 'DH', bats: 'R' },
      { id: 'tor-b6', name: 'Álex Zambrano', number: 18, position: 'RF', bats: 'R' },
      { id: 'tor-b7', name: 'Gilberto Ulloa', number: 38, position: 'C', bats: 'R' },
      { id: 'tor-b8', name: 'Franco Medrano', number: 20, position: 'LF', bats: 'L' },
      { id: 'tor-b9', name: 'Enrique Topete', number: 7, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'tor-p1', name: 'Germán Ruelas', number: 42, throws: 'R', role: 'Abridor 1' },
      { id: 'tor-p2', name: 'Oswaldo Tejeda', number: 27, throws: 'L', role: 'Abridor 2' },
      { id: 'tor-p3', name: 'Héctor Curiel', number: 57, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'map',
    name: 'Mapaches Nocturnos',
    shortName: 'MAP',
    city: 'Parque del Roble',
    stadium: 'Campo Linterna',
    primaryColor: '#6D28D9',
    secondaryColor: '#0F172A',
    accentColor: '#E9D5FF',
    emblem: 'raccoon',
    lineup: [
      { id: 'map-b1', name: 'Édgar "Antifaz" Yocupicio', number: 3, position: 'CF', bats: 'L' },
      { id: 'map-b2', name: 'Rogelio Zamorano', number: 8, position: 'SS', bats: 'R' },
      { id: 'map-b3', name: 'Pascual Flores', number: 29, position: '1B', bats: 'L' },
      { id: 'map-b4', name: 'Teodoro Márquez', number: 49, position: 'DH', bats: 'R' },
      { id: 'map-b5', name: 'Ignacio Valenzuela', number: 16, position: 'LF', bats: 'R' },
      { id: 'map-b6', name: 'Clemente Duarte', number: 11, position: '3B', bats: 'R' },
      { id: 'map-b7', name: 'Valente Almada', number: 31, position: 'C', bats: 'S' },
      { id: 'map-b8', name: 'Bautista Morales', number: 24, position: 'RF', bats: 'L' },
      { id: 'map-b9', name: 'Joel Quiroz', number: 6, position: '2B', bats: 'R' },
    ],
    pitchers: [
      { id: 'map-p1', name: 'Adolfo Borbón', number: 36, throws: 'R', role: 'Abridor 1' },
      { id: 'map-p2', name: 'Saúl Palomares', number: 50, throws: 'L', role: 'Abridor 2' },
      { id: 'map-p3', name: 'Eusebio Talamante', number: 26, throws: 'R', role: 'Abridor 3' },
    ],
  },
];

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 997;
  }
  return h;
}

function clampRating(val: number): number {
  return Math.max(52, Math.min(95, Math.round(val)));
}

function buildBatterRatings(batter: Batter, orderIndex: number): BatterRatings {
  const seed = hashSeed(batter.id);
  const jitter = (offset: number) => ((seed + offset * 17) % 13) - 6;

  let baseContact = 74;
  let basePower = 68;
  let baseVision = 74;
  let baseSpeed = 68;

  if (orderIndex === 0 || orderIndex === 1) {
    baseContact = 83;
    basePower = 64;
    baseVision = 82;
    baseSpeed = 87;
  } else if (orderIndex === 2 || orderIndex === 3) {
    baseContact = 80;
    basePower = 88;
    baseVision = 76;
    baseSpeed = 63;
  } else if (orderIndex === 4) {
    baseContact = 77;
    basePower = 81;
    baseVision = 74;
    baseSpeed = 68;
  } else if (batter.position === 'C') {
    baseContact = 72;
    basePower = 73;
    baseVision = 75;
    baseSpeed = 57;
  } else if (batter.position === 'SS' || batter.position === '2B' || batter.position === 'CF') {
    baseSpeed = 78;
    baseContact = 75;
  }

  return {
    contact: clampRating(baseContact + jitter(1)),
    power: clampRating(basePower + jitter(2)),
    vision: clampRating(baseVision + jitter(3)),
    speed: clampRating(baseSpeed + jitter(4)),
  };
}

function buildPitcherRatings(pitcher: Pitcher, idx: number): {
  ratings: PitcherRatings;
  pitches: PitchType[];
} {
  const seed = hashSeed(pitcher.id);
  const jitter = (offset: number) => ((seed + offset * 19) % 11) - 5;
  const tierBonus = idx === 0 ? 6 : idx === 1 ? 2 : -1;

  return {
    ratings: {
      velocity: clampRating(80 + tierBonus + jitter(1)),
      control: clampRating(78 + tierBonus + jitter(2)),
      break: clampRating(79 + tierBonus + jitter(3)),
      stamina: clampRating(82 + tierBonus + jitter(4)),
    },
    pitches: ['4SFB', 'SL', 'CB', 'CH'],
  };
}

export const LEAGUE_TEAMS: Team[] = RAW_LEAGUE_TEAMS.map((team) => ({
  ...team,
  lineup: team.lineup.map((b, idx) => ({
    ...b,
    ratings: b.ratings ?? buildBatterRatings(b, idx),
  })),
  pitchers: team.pitchers.map((p, idx) => {
    const built = buildPitcherRatings(p, idx);
    return {
      ...p,
      ratings: p.ratings ?? built.ratings,
      pitches: p.pitches ?? built.pitches,
    };
  }),
}));

export const TEAM_BY_ID: Record<string, Team> = Object.fromEntries(
  LEAGUE_TEAMS.map((team) => [team.id, team]),
);

export function getTeamById(id: string): Team {
  const team = TEAM_BY_ID[id];
  if (!team) {
    throw new Error(`Equipo desconocido: ${id}`);
  }
  return team;
}
