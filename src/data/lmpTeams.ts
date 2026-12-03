import type {
  Batter,
  BatterRatings,
  Pitcher,
  PitcherRatings,
  PitchType,
  Team,
} from '../types/baseball';

const RAW_LMP_TEAMS: Team[] = [
  {
    id: 'hmo',
    name: 'Naranjeros de Hermosillo',
    shortName: 'HMO',
    city: 'Hermosillo, Son.',
    stadium: 'Estadio Fernando Valenzuela',
    primaryColor: '#F97316',
    secondaryColor: '#111827',
    accentColor: '#FDBA74',
    emblem: 'orange',
    lineup: [
      { id: 'hmo-b1', name: 'Mateo Robles', number: 7, position: 'CF', bats: 'L' },
      { id: 'hmo-b2', name: 'Carlos Montiel', number: 12, position: 'SS', bats: 'R' },
      { id: 'hmo-b3', name: 'Diego Coronado', number: 24, position: '1B', bats: 'L' },
      { id: 'hmo-b4', name: 'Rafael Salcido', number: 44, position: 'DH', bats: 'R' },
      { id: 'hmo-b5', name: 'Andrés Bojórquez', number: 18, position: 'RF', bats: 'R' },
      { id: 'hmo-b6', name: 'Luis Á. Durazo', number: 9, position: '3B', bats: 'R' },
      { id: 'hmo-b7', name: 'Sebastián Terán', number: 27, position: 'C', bats: 'R' },
      { id: 'hmo-b8', name: 'Héctor Grijalva', number: 15, position: 'LF', bats: 'S' },
      { id: 'hmo-b9', name: 'Emilio Valenzuela', number: 4, position: '2B', bats: 'L' },
    ],
    pitchers: [
      { id: 'hmo-p1', name: 'Rodrigo Encinas', number: 34, throws: 'L', role: 'Abridor 1' },
      { id: 'hmo-p2', name: 'Víctor Mendívil', number: 52, throws: 'R', role: 'Abridor 2' },
      { id: 'hmo-p3', name: 'Bruno Gastélum', number: 21, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'cul',
    name: 'Tomateros de Culiacán',
    shortName: 'CUL',
    city: 'Culiacán, Sin.',
    stadium: 'Estadio Tomateros',
    primaryColor: '#7F1D1D',
    secondaryColor: '#1E293B',
    accentColor: '#F87171',
    emblem: 'tomato',
    lineup: [
      { id: 'cul-b1', name: 'Jairo Beltrán', number: 3, position: 'CF', bats: 'S' },
      { id: 'cul-b2', name: 'Óscar Quiñónez', number: 14, position: '2B', bats: 'L' },
      { id: 'cul-b3', name: 'Esteban Félix', number: 33, position: '1B', bats: 'R' },
      { id: 'cul-b4', name: 'Mauricio Zazueta', number: 29, position: 'DH', bats: 'L' },
      { id: 'cul-b5', name: 'Gabriel Inzunza', number: 22, position: 'LF', bats: 'R' },
      { id: 'cul-b6', name: 'Adrián Cota', number: 11, position: '3B', bats: 'R' },
      { id: 'cul-b7', name: 'Noé Ceballos', number: 41, position: 'C', bats: 'R' },
      { id: 'cul-b8', name: 'Patricio Armenta', number: 8, position: 'RF', bats: 'L' },
      { id: 'cul-b9', name: 'Fabián Osuna', number: 6, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'cul-p1', name: 'Efraín Chávez', number: 45, throws: 'R', role: 'Abridor 1' },
      { id: 'cul-p2', name: 'Iván Leyva', number: 31, throws: 'L', role: 'Abridor 2' },
      { id: 'cul-p3', name: 'Daniel Verdugo', number: 58, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'obr',
    name: 'Yaquis de Obregón',
    shortName: 'OBR',
    city: 'Cd. Obregón, Son.',
    stadium: 'Estadio Yaquis',
    primaryColor: '#1D4ED8',
    secondaryColor: '#0F172A',
    accentColor: '#93C5FD',
    emblem: 'archer',
    lineup: [
      { id: 'obr-b1', name: 'Kevin Bórquez', number: 1, position: 'CF', bats: 'L' },
      { id: 'obr-b2', name: 'Samuel Ibarra', number: 10, position: 'SS', bats: 'R' },
      { id: 'obr-b3', name: 'Tomás Castelo', number: 25, position: '3B', bats: 'R' },
      { id: 'obr-b4', name: 'César Orozco', number: 48, position: '1B', bats: 'L' },
      { id: 'obr-b5', name: 'Armando Lagarda', number: 19, position: 'DH', bats: 'R' },
      { id: 'obr-b6', name: 'Braulio Parra', number: 28, position: 'RF', bats: 'L' },
      { id: 'obr-b7', name: 'Nicolás Soto', number: 36, position: 'C', bats: 'R' },
      { id: 'obr-b8', name: 'Dante Valdés', number: 17, position: 'LF', bats: 'R' },
      { id: 'obr-b9', name: 'René Morales', number: 5, position: '2B', bats: 'S' },
    ],
    pitchers: [
      { id: 'obr-p1', name: 'Octavio Félix', number: 38, throws: 'R', role: 'Abridor 1' },
      { id: 'obr-p2', name: 'Miguel Esquer', number: 49, throws: 'L', role: 'Abridor 2' },
      { id: 'obr-p3', name: 'Ulises Campoy', number: 23, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'maz',
    name: 'Venados de Mazatlán',
    shortName: 'MAZ',
    city: 'Mazatlán, Sin.',
    stadium: 'Estadio Teodoro Mariscal',
    primaryColor: '#DC2626',
    secondaryColor: '#18181B',
    accentColor: '#FCA5A5',
    emblem: 'deer',
    lineup: [
      { id: 'maz-b1', name: 'Gael Tirado', number: 2, position: '2B', bats: 'L' },
      { id: 'maz-b2', name: 'Sergio Lizárraga', number: 13, position: 'CF', bats: 'R' },
      { id: 'maz-b3', name: 'Julián Peraza', number: 30, position: '1B', bats: 'L' },
      { id: 'maz-b4', name: 'Leonardo Quintero', number: 42, position: 'DH', bats: 'R' },
      { id: 'maz-b5', name: 'Marcos Páez', number: 20, position: 'LF', bats: 'R' },
      { id: 'maz-b6', name: 'Pablo Burgueño', number: 16, position: '3B', bats: 'R' },
      { id: 'maz-b7', name: 'Xavier Bastidas', number: 35, position: 'C', bats: 'R' },
      { id: 'maz-b8', name: 'Saúl Navarro', number: 21, position: 'RF', bats: 'L' },
      { id: 'maz-b9', name: 'Tadeo Flores', number: 9, position: 'SS', bats: 'S' },
    ],
    pitchers: [
      { id: 'maz-p1', name: 'Benjamín Osako', number: 54, throws: 'R', role: 'Abridor 1' },
      { id: 'maz-p2', name: 'Arturo Loaiza', number: 32, throws: 'L', role: 'Abridor 2' },
      { id: 'maz-p3', name: 'Claudio Ríos', number: 47, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'jal',
    name: 'Charros de Jalisco',
    shortName: 'JAL',
    city: 'Zapopan, Jal.',
    stadium: 'Estadio Panamericano',
    primaryColor: '#0284C7',
    secondaryColor: '#1E293B',
    accentColor: '#FACC15',
    emblem: 'horse',
    lineup: [
      { id: 'jal-b1', name: 'Iker Plasencia', number: 8, position: 'CF', bats: 'R' },
      { id: 'jal-b2', name: 'Alonso Lomelí', number: 4, position: '2B', bats: 'L' },
      { id: 'jal-b3', name: 'Ernesto Solórzano', number: 26, position: '1B', bats: 'L' },
      { id: 'jal-b4', name: 'Darío Villaseñor', number: 50, position: 'DH', bats: 'R' },
      { id: 'jal-b5', name: 'Joaquín Aceves', number: 15, position: '3B', bats: 'R' },
      { id: 'jal-b6', name: 'Horacio Magaña', number: 24, position: 'RF', bats: 'R' },
      { id: 'jal-b7', name: 'Gerardo Guzmán', number: 39, position: 'C', bats: 'S' },
      { id: 'jal-b8', name: 'Raúl Tejeda', number: 12, position: 'LF', bats: 'L' },
      { id: 'jal-b9', name: 'Camilo Covarrubias', number: 6, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'jal-p1', name: 'Aarón Castellanos', number: 40, throws: 'L', role: 'Abridor 1' },
      { id: 'jal-p2', name: 'Humberto Ocampo', number: 55, throws: 'R', role: 'Abridor 2' },
      { id: 'jal-p3', name: 'Salvador Iñiguez', number: 29, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'moc',
    name: 'Cañeros de Los Mochis',
    shortName: 'MOC',
    city: 'Los Mochis, Sin.',
    stadium: 'Chevron Park',
    primaryColor: '#15803D',
    secondaryColor: '#052E16',
    accentColor: '#FDE047',
    emblem: 'cane',
    lineup: [
      { id: 'moc-b1', name: 'Yael Cárdenas', number: 5, position: 'CF', bats: 'L' },
      { id: 'moc-b2', name: 'Bruno Sepúlveda', number: 11, position: 'SS', bats: 'R' },
      { id: 'moc-b3', name: 'Guillermo Ruiz', number: 31, position: '3B', bats: 'R' },
      { id: 'moc-b4', name: 'Orlando Rojo', number: 45, position: '1B', bats: 'L' },
      { id: 'moc-b5', name: 'Ezequiel Galaviz', number: 27, position: 'DH', bats: 'R' },
      { id: 'moc-b6', name: 'David Heredia', number: 18, position: 'LF', bats: 'R' },
      { id: 'moc-b7', name: 'Isaac Mondragón', number: 34, position: 'C', bats: 'R' },
      { id: 'moc-b8', name: 'Néstor Espinoza', number: 14, position: 'RF', bats: 'L' },
      { id: 'moc-b9', name: 'Alan Fierro', number: 3, position: '2B', bats: 'S' },
    ],
    pitchers: [
      { id: 'moc-p1', name: 'Rubén Balderrama', number: 48, throws: 'R', role: 'Abridor 1' },
      { id: 'moc-p2', name: 'Félix Apodaca', number: 37, throws: 'L', role: 'Abridor 2' },
      { id: 'moc-p3', name: 'Javier Urías', number: 59, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'mxl',
    name: 'Águilas de Mexicali',
    shortName: 'MXL',
    city: 'Mexicali, B.C.',
    stadium: 'El Nido de los Águilas',
    primaryColor: '#B91C1C',
    secondaryColor: '#1E293B',
    accentColor: '#F59E0B',
    emblem: 'eagle',
    lineup: [
      { id: 'mxl-b1', name: 'Ángel Cienfuegos', number: 7, position: 'CF', bats: 'S' },
      { id: 'mxl-b2', name: 'Víctor Carrillo', number: 16, position: '2B', bats: 'R' },
      { id: 'mxl-b3', name: 'Eduardo Meza', number: 23, position: '1B', bats: 'L' },
      { id: 'mxl-b4', name: 'Ramón Alcaraz', number: 43, position: 'DH', bats: 'R' },
      { id: 'mxl-b5', name: 'Héctor Murillo', number: 19, position: 'RF', bats: 'R' },
      { id: 'mxl-b6', name: 'Simón Castañeda', number: 10, position: '3B', bats: 'L' },
      { id: 'mxl-b7', name: 'Omar Tapia', number: 32, position: 'C', bats: 'R' },
      { id: 'mxl-b8', name: 'Elías Rentería', number: 21, position: 'LF', bats: 'R' },
      { id: 'mxl-b9', name: 'Lázaro Ponce', number: 4, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'mxl-p1', name: 'Martín Salgado', number: 44, throws: 'R', role: 'Abridor 1' },
      { id: 'mxl-p2', name: 'Cristian Rosas', number: 28, throws: 'L', role: 'Abridor 2' },
      { id: 'mxl-p3', name: 'Jorge Noriega', number: 51, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'gve',
    name: 'Algodoneros de Guasave',
    shortName: 'GVE',
    city: 'Guasave, Sin.',
    stadium: 'Kuroda Park',
    primaryColor: '#2563EB',
    secondaryColor: '#0F172A',
    accentColor: '#E2E8F0',
    emblem: 'cotton',
    lineup: [
      { id: 'gve-b1', name: 'Lauro Peñuelas', number: 9, position: 'CF', bats: 'L' },
      { id: 'gve-b2', name: 'Fabián Sotelo', number: 12, position: 'SS', bats: 'R' },
      { id: 'gve-b3', name: 'Arturo Ahumada', number: 28, position: '1B', bats: 'L' },
      { id: 'gve-b4', name: 'Julio Cervantes', number: 47, position: 'DH', bats: 'R' },
      { id: 'gve-b5', name: 'Beto Luque', number: 17, position: 'LF', bats: 'R' },
      { id: 'gve-b6', name: 'Diego Báez', number: 15, position: '3B', bats: 'S' },
      { id: 'gve-b7', name: 'César Pineda', number: 30, position: 'C', bats: 'R' },
      { id: 'gve-b8', name: 'Mauricio Arredondo', number: 22, position: 'RF', bats: 'L' },
      { id: 'gve-b9', name: 'Iván Gámez', number: 2, position: '2B', bats: 'R' },
    ],
    pitchers: [
      { id: 'gve-p1', name: 'Daniel Bojórquez', number: 35, throws: 'L', role: 'Abridor 1' },
      { id: 'gve-p2', name: 'Pablo Figueroa', number: 53, throws: 'R', role: 'Abridor 2' },
      { id: 'gve-p3', name: 'Ramiro Valdez', number: 41, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'nay',
    name: 'Jaguares de Nayarit',
    shortName: 'NAY',
    city: 'Tepic, Nay.',
    stadium: 'Estadio Coloso del Pacífico',
    primaryColor: '#D97706',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    emblem: 'jaguar',
    lineup: [
      { id: 'nay-b1', name: 'Damián Ocegueda', number: 1, position: 'CF', bats: 'S' },
      { id: 'nay-b2', name: 'Axel Partida', number: 14, position: '2B', bats: 'L' },
      { id: 'nay-b3', name: 'Santiago Munguía', number: 25, position: '3B', bats: 'R' },
      { id: 'nay-b4', name: 'Lorenzo Bernal', number: 46, position: '1B', bats: 'L' },
      { id: 'nay-b5', name: 'Matías Coronado', number: 33, position: 'DH', bats: 'R' },
      { id: 'nay-b6', name: 'Álex Zambrano', number: 18, position: 'RF', bats: 'R' },
      { id: 'nay-b7', name: 'Gilberto Ulloa', number: 38, position: 'C', bats: 'R' },
      { id: 'nay-b8', name: 'Franco Medrano', number: 20, position: 'LF', bats: 'L' },
      { id: 'nay-b9', name: 'Enrique Topete', number: 7, position: 'SS', bats: 'R' },
    ],
    pitchers: [
      { id: 'nay-p1', name: 'Germán Ruelas', number: 42, throws: 'R', role: 'Abridor 1' },
      { id: 'nay-p2', name: 'Oswaldo Tejeda', number: 27, throws: 'L', role: 'Abridor 2' },
      { id: 'nay-p3', name: 'Héctor Curiel', number: 57, throws: 'R', role: 'Abridor 3' },
    ],
  },
  {
    id: 'nav',
    name: 'Mayos de Navojoa',
    shortName: 'NAV',
    city: 'Navojoa, Son.',
    stadium: 'Estadio Manuel Ciclón Echeverría',
    primaryColor: '#E11D48',
    secondaryColor: '#1E293B',
    accentColor: '#FDA4AF',
    emblem: 'tribe',
    lineup: [
      { id: 'nav-b1', name: 'Édgar Yocupicio', number: 3, position: 'CF', bats: 'L' },
      { id: 'nav-b2', name: 'Rogelio Zamorano', number: 8, position: 'SS', bats: 'R' },
      { id: 'nav-b3', name: 'Pascual Flores', number: 29, position: '1B', bats: 'L' },
      { id: 'nav-b4', name: 'Teodoro Márquez', number: 49, position: 'DH', bats: 'R' },
      { id: 'nav-b5', name: 'Ignacio Valenzuela', number: 16, position: 'LF', bats: 'R' },
      { id: 'nav-b6', name: 'Clemente Duarte', number: 11, position: '3B', bats: 'R' },
      { id: 'nav-b7', name: 'Valente Almada', number: 31, position: 'C', bats: 'S' },
      { id: 'nav-b8', name: 'Bautista Morales', number: 24, position: 'RF', bats: 'L' },
      { id: 'nav-b9', name: 'Joel Quiroz', number: 6, position: '2B', bats: 'R' },
    ],
    pitchers: [
      { id: 'nav-p1', name: 'Adolfo Borbón', number: 36, throws: 'R', role: 'Abridor 1' },
      { id: 'nav-p2', name: 'Saúl Palomares', number: 50, throws: 'L', role: 'Abridor 2' },
      { id: 'nav-p3', name: 'Eusebio Talamante', number: 26, throws: 'R', role: 'Abridor 3' },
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

  // Perfil realista según orden al bat (1-2 rápidos/contacto, 3-5 poder, 6-9 balanceado)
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

export const LMP_TEAMS: Team[] = RAW_LMP_TEAMS.map((team) => ({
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
  LMP_TEAMS.map((team) => [team.id, team]),
);

export function getTeamById(id: string): Team {
  const team = TEAM_BY_ID[id];
  if (!team) {
    throw new Error(`Equipo desconocido: ${id}`);
  }
  return team;
}
