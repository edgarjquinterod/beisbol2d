import type { DiceOutcomeEntry } from '../types/baseball';

export const DICE_TABLE: DiceOutcomeEntry[] = [
  // Columna 0 (izquierda en tablero)
  { key: '1-1', d1: 1, d2: 1, code: 'HR', label: 'HOME RUN', shortLabel: 'HR', category: 'hr', column: 0 },
  { key: '1-2', d1: 1, d2: 2, code: '2B', label: 'DOBLE', shortLabel: '2B', category: 'hit', column: 0 },
  { key: '1-3', d1: 1, d2: 3, code: 'FO', label: 'FLY OUT', shortLabel: 'FO', category: 'out', column: 0 },
  { key: '1-4', d1: 1, d2: 4, code: 'BB', label: 'BASE POR BOLAS', shortLabel: 'BB', category: 'walk', column: 0 },
  { key: '1-5', d1: 1, d2: 5, code: 'PO', label: 'POP OUT', shortLabel: 'PO', category: 'out', column: 0 },
  { key: '1-6', d1: 1, d2: 6, code: '1B', label: 'SENCILLO', shortLabel: '1B', category: 'hit', column: 0 },
  { key: '2-2', d1: 2, d2: 2, code: 'DP', label: 'DOBLE PLAY', shortLabel: 'DP', category: 'out', column: 0 },

  // Columna 1 (centro en tablero)
  { key: '2-3', d1: 2, d2: 3, code: 'GO', label: 'GROUND OUT', shortLabel: 'GO', category: 'out', column: 1 },
  { key: '2-4', d1: 2, d2: 4, code: 'SO', label: 'STRIKE OUT', shortLabel: 'SO', category: 'out', column: 1 },
  { key: '2-5', d1: 2, d2: 5, code: '1B', label: 'SENCILLO', shortLabel: '1B', category: 'hit', column: 1 },
  { key: '2-6', d1: 2, d2: 6, code: 'SO', label: 'STRIKE OUT', shortLabel: 'SO', category: 'out', column: 1 },
  { key: '3-3', d1: 3, d2: 3, code: 'BB', label: 'BASE POR BOLAS', shortLabel: 'BB', category: 'walk', column: 1 },
  { key: '3-4', d1: 3, d2: 4, code: '3B', label: 'TRIPLE', shortLabel: '3B', category: 'hit', column: 1 },
  { key: '3-5', d1: 3, d2: 5, code: 'GO', label: 'GROUND OUT', shortLabel: 'GO', category: 'out', column: 1 },

  // Columna 2 (derecha en tablero)
  { key: '3-6', d1: 3, d2: 6, code: 'FO', label: 'FLY OUT', shortLabel: 'FO', category: 'out', column: 2 },
  { key: '4-4', d1: 4, d2: 4, code: 'BB', label: 'BASE POR BOLAS', shortLabel: 'BB', category: 'walk', column: 2 },
  { key: '4-5', d1: 4, d2: 5, code: 'PO', label: 'POP OUT', shortLabel: 'PO', category: 'out', column: 2 },
  { key: '4-6', d1: 4, d2: 6, code: 'SO', label: 'STRIKE OUT', shortLabel: 'SO', category: 'out', column: 2 },
  { key: '5-5', d1: 5, d2: 5, code: '2B', label: 'DOBLE', shortLabel: '2B', category: 'hit', column: 2 },
  { key: '5-6', d1: 5, d2: 6, code: 'SF', label: 'FLY DE SACRIFICIO', shortLabel: 'SF', category: 'out', column: 2 },
  { key: '6-6', d1: 6, d2: 6, code: 'HR', label: 'HOME RUN', shortLabel: 'HR', category: 'hr', column: 2 },
];

const OUTCOME_BY_KEY = new Map<string, DiceOutcomeEntry>(
  DICE_TABLE.map((entry) => [entry.key, entry]),
);

export function lookupDiceOutcome(d1: number, d2: number): DiceOutcomeEntry {
  const low = Math.min(d1, d2);
  const high = Math.max(d1, d2);
  const key = `${low}-${high}`;
  const found = OUTCOME_BY_KEY.get(key);
  if (!found) {
    throw new Error(`Combinación de dados inválida: ${d1}-${d2}`);
  }
  return found;
}
