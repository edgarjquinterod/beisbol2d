import type {
  CardGameState,
  JokerEffectId,
  OutcomeCode,
  PlayCard,
  PlayCardCategory,
  TacticalCard,
  TacticalCardId,
  TacticalCardSide,
} from '../types/baseball';

export interface PlayCardTemplate {
  templateId: string;
  count: number;
  title: string;
  subtitle: string;
  emoji: string;
  code: OutcomeCode;
  category: PlayCardCategory;
  jokerId?: JokerEffectId;
}

export const PLAY_CARD_TEMPLATES: PlayCardTemplate[] = [
  // 42 Jugadas clásicas
  {
    templateId: 'hr',
    count: 3,
    title: '¡Cuadrangular!',
    subtitle: 'Tablazo limpio detrás de la barda',
    emoji: '💥',
    code: 'HR',
    category: 'hr',
  },
  {
    templateId: '3b',
    count: 2,
    title: 'Triple al Rincón',
    subtitle: 'Pega en la esquina y vuela a tercera',
    emoji: '🚀',
    code: '3B',
    category: 'hit',
  },
  {
    templateId: '2b',
    count: 5,
    title: 'Doble de Barda',
    subtitle: 'Línea profunda por el callejón',
    emoji: '⚡',
    code: '2B',
    category: 'hit',
  },
  {
    templateId: '1b',
    count: 7,
    title: 'Sencillo Limpio',
    subtitle: 'Imparable al jardín',
    emoji: '🏏',
    code: '1B',
    category: 'hit',
  },
  {
    templateId: 'bb',
    count: 5,
    title: 'Base por Bolas',
    subtitle: 'Cuatro malas con paciencia de acero',
    emoji: '🚶',
    code: 'BB',
    category: 'walk',
  },
  {
    templateId: 'so',
    count: 7,
    title: 'Ponche Tirándole',
    subtitle: 'Abanica la brisa con recta de humo',
    emoji: '🔥',
    code: 'SO',
    category: 'out',
  },
  {
    templateId: 'go',
    count: 4,
    title: 'Rola al Cuadro',
    subtitle: 'Out de rutina en la inicial',
    emoji: '⚾',
    code: 'GO',
    category: 'out',
  },
  {
    templateId: 'fo',
    count: 4,
    title: 'Elevado al Jardín',
    subtitle: 'Atrapada cómoda bajo el cielo',
    emoji: '🧤',
    code: 'FO',
    category: 'out',
  },
  {
    templateId: 'po',
    count: 2,
    title: 'Globo al Cuadro',
    subtitle: 'Pop out sin peligro',
    emoji: '🎈',
    code: 'PO',
    category: 'out',
  },
  {
    templateId: 'dp',
    count: 2,
    title: 'Doble Play',
    subtitle: '6-4-3 de libro si hay corredor en 1ª',
    emoji: '✌️',
    code: 'DP',
    category: 'out',
  },
  {
    templateId: 'sf',
    count: 1,
    title: 'Fly de Sacrificio',
    subtitle: 'Pisa y corre desde tercera con < 2 outs',
    emoji: '🕊️',
    code: 'SF',
    category: 'out',
  },

  // 6 Eventos especiales
  {
    templateId: 'err',
    count: 2,
    title: 'Error del Cuadro',
    subtitle: 'Se le escurre entre las piernas, avanzan 1 base',
    emoji: '🙈',
    code: 'ERR',
    category: 'event',
  },
  {
    templateId: 'hbp',
    count: 2,
    title: '¡Pelotazo!',
    subtitle: 'Directo al codo, camina a primera',
    emoji: '🩹',
    code: 'HBP',
    category: 'event',
  },
  {
    templateId: 'wp',
    count: 2,
    title: 'Wild Pitch',
    subtitle: 'Picheo salvaje, avanzan corredores sin out',
    emoji: '💨',
    code: 'WP',
    category: 'event',
  },

  // 8 Jokers chuscos
  {
    templateId: 'joker-brawl',
    count: 1,
    title: '¡Vaciado de Bancas!',
    subtitle: 'Pelotazo + bronca: 1B, relevo forzado y rival pierde 1 táctica',
    emoji: '🥊',
    code: 'HBP',
    category: 'joker',
    jokerId: 'brawl',
  },
  {
    templateId: 'joker-dog',
    count: 1,
    title: '¡Perrito en el Campo!',
    subtitle: 'Un firulais roba la bola: repite turno y robas +1 táctica',
    emoji: '🐕',
    code: 'WP',
    category: 'joker',
    jokerId: 'dog_on_field',
  },
  {
    templateId: 'joker-ump',
    count: 1,
    title: '¡Ampáyer Ciego!',
    subtitle: '50% Base por Bolas regalada / 50% Ponche inventado',
    emoji: '🕶️',
    code: 'BB',
    category: 'joker',
    jokerId: 'blind_ump',
  },
  {
    templateId: 'joker-bounce',
    count: 1,
    title: '¡Rebote Loco!',
    subtitle: 'Pega en la cubeta de semillas: Doble cómico + Error',
    emoji: '🤪',
    code: '2B',
    category: 'joker',
    jokerId: 'crazy_bounce',
  },
  {
    templateId: 'joker-vendor',
    count: 1,
    title: '¡Pelotazo al Vendedor!',
    subtitle: 'Si hay corredores avanzan 1 base gratis; si no, 1B de suerte',
    emoji: '🌮',
    code: 'WP',
    category: 'joker',
    jokerId: 'beer_vendor',
  },
  {
    templateId: 'joker-wave',
    count: 1,
    title: '¡Ola Gigante!',
    subtitle: 'La grada distrae al pitcher: BB gratis + robas 1 táctica',
    emoji: '🌊',
    code: 'BB',
    category: 'joker',
    jokerId: 'stadium_wave',
  },
  {
    templateId: 'joker-glove',
    count: 1,
    title: '¡Guante Roto!',
    subtitle: 'La bola atraviesa el guante: Error (ERR) y avanzan 1 base',
    emoji: '🕳️',
    code: 'ERR',
    category: 'joker',
    jokerId: 'broken_glove',
  },
  {
    templateId: 'joker-cork',
    count: 1,
    title: '¡Bate de Corcho!',
    subtitle: '50% descubierto (GO y pierdes 1 táctica) / 50% Triple limpio',
    emoji: '🪵',
    code: '3B',
    category: 'joker',
    jokerId: 'corked_bat',
  },
];

export interface TacticalCardTemplate {
  id: TacticalCardId;
  side: TacticalCardSide;
  title: string;
  shortTitle: string;
  description: string;
  emoji: string;
  immediate: boolean;
}

export const TACTICAL_CARD_TEMPLATES: TacticalCardTemplate[] = [
  {
    id: 'steal',
    side: 'offense',
    title: 'Robo de Base',
    shortTitle: 'Robo',
    description: 'Intento inmediato de robo según velocidad del corredor vs. catcher.',
    emoji: '⚡',
    immediate: true,
  },
  {
    id: 'bunt',
    side: 'offense',
    title: 'Toque Sorpresa',
    shortTitle: 'Toque',
    description: 'Sacrificio inmediato: avanzan corredores (+hit si el bateador es veloz).',
    emoji: '⚾',
    immediate: true,
  },
  {
    id: 'clutch_swing',
    side: 'offense',
    title: 'Swing Clutch',
    shortTitle: 'Clutch',
    description: 'Mejora 1B→2B→3B→HR en este turno (poder ≥80 convierte FO/PO en 1B).',
    emoji: '🔥',
    immediate: false,
  },
  {
    id: 'eagle_eye',
    side: 'offense',
    title: 'Ojo de Águila',
    shortTitle: 'Águila',
    description: 'Mira 2 cartas del tope del mazo y elige cuál se juega en este turno.',
    emoji: '🦅',
    immediate: false,
  },
  {
    id: 'golden_glove',
    side: 'defense',
    title: 'Guante de Oro',
    shortTitle: 'Guante',
    description: 'Si sale 1B, 2B o Error, el jardinero se lanza y la convierte en Fly Out.',
    emoji: '🧤',
    immediate: false,
  },
  {
    id: 'tight_pitch',
    side: 'defense',
    title: 'Picheo Cerrado',
    shortTitle: 'Cerrado',
    description: 'Si sale cualquier Hit o HR del mazo, lo anula y fuerza sacar otro reemplazo.',
    emoji: '🎯',
    immediate: false,
  },
  {
    id: 'intentional_walk',
    side: 'defense',
    title: 'Boleto Intencional',
    shortTitle: 'Boleto',
    description: 'Otorga Base por Bolas inmediata sin gastar carta del mazo.',
    emoji: '🛑',
    immediate: true,
  },
  {
    id: 'infield_in',
    side: 'defense',
    title: 'Cuadro Adentro',
    shortTitle: 'Cuadro',
    description: 'Frena Fly de Sacrificio y convierte rola/elevado en Doble Play si hay corredor en 1ª.',
    emoji: '🛡️',
    immediate: false,
  },
];

export const JOKER_CATALOG = PLAY_CARD_TEMPLATES.filter((t) => t.category === 'joker');

export function buildPlayDeck(): PlayCard[] {
  const cards: PlayCard[] = [];
  let seq = 1;
  for (const tpl of PLAY_CARD_TEMPLATES) {
    for (let i = 0; i < tpl.count; i++) {
      cards.push({
        instanceId: `card-${tpl.templateId}-${seq}`,
        templateId: tpl.templateId,
        title: tpl.title,
        subtitle: tpl.subtitle,
        emoji: tpl.emoji,
        code: tpl.code,
        category: tpl.category,
        jokerId: tpl.jokerId,
      });
      seq += 1;
    }
  }
  return cards;
}

export function drawTacticalCard(
  currentHand: TacticalCard[],
  rng: () => number = Math.random,
  seqHint = Date.now(),
): TacticalCard {
  const offCount = currentHand.filter((c) => c.side === 'offense').length;
  const defCount = currentHand.filter((c) => c.side === 'defense').length;

  let pool = TACTICAL_CARD_TEMPLATES;
  if (offCount >= 2 && defCount === 0) {
    pool = TACTICAL_CARD_TEMPLATES.filter((t) => t.side === 'defense');
  } else if (defCount >= 2 && offCount === 0) {
    pool = TACTICAL_CARD_TEMPLATES.filter((t) => t.side === 'offense');
  }

  const existingIds = new Set(currentHand.map((c) => c.id));
  const nonDuplicate = pool.filter((t) => !existingIds.has(t.id));
  const candidates = nonDuplicate.length > 0 ? nonDuplicate : pool;
  const chosen = candidates[Math.floor(rng() * candidates.length) % candidates.length];

  return {
    instanceId: `tac-${chosen.id}-${seqHint}-${Math.floor(rng() * 100000)}`,
    id: chosen.id,
    side: chosen.side,
    title: chosen.title,
    shortTitle: chosen.shortTitle,
    description: chosen.description,
    emoji: chosen.emoji,
    immediate: chosen.immediate,
  };
}

export function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createInitialCardState(rng: () => number = Math.random): CardGameState {
  const drawPile = shuffleCards(buildPlayDeck(), rng);
  const awayHand: TacticalCard[] = [];
  const homeHand: TacticalCard[] = [];
  for (let i = 0; i < 3; i++) {
    awayHand.push(drawTacticalCard(awayHand, rng, i + 1));
    homeHand.push(drawTacticalCard(homeHand, rng, i + 10));
  }
  return {
    drawPile,
    discardPile: [],
    reshuffleCount: 0,
    hands: {
      away: awayHand,
      home: homeHand,
    },
    armedOffense: null,
    armedDefense: null,
    eagleEyeChoices: null,
    lastCardPlayed: null,
    lastTacticalTriggered: null,
    lastJokerPopup: null,
  };
}
