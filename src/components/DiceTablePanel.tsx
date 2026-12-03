import { DICE_TABLE } from '../data/diceTable';
import type { DiceOutcomeEntry } from '../types/baseball';
import { DiceFace } from './DiceFace';

interface DiceTablePanelProps {
  activeKey: string | null;
  bare?: boolean;
}

const CATEGORY_STYLES: Record<
  DiceOutcomeEntry['category'],
  { row: string; activeRow: string }
> = {
  hr: {
    row: 'border-amber-500/25 bg-amber-950/25',
    activeRow:
      'border-amber-300 bg-amber-500/30 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.45)]',
  },
  hit: {
    row: 'border-emerald-500/25 bg-emerald-950/25',
    activeRow:
      'border-emerald-300 bg-emerald-500/30 ring-2 ring-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.4)]',
  },
  walk: {
    row: 'border-sky-500/25 bg-sky-950/25',
    activeRow:
      'border-sky-300 bg-sky-500/30 ring-2 ring-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.4)]',
  },
  out: {
    row: 'border-slate-700/70 bg-slate-900/70',
    activeRow:
      'border-rose-300 bg-rose-500/30 ring-2 ring-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.4)]',
  },
};

export function DiceTablePanel({ activeKey, bare = false }: DiceTablePanelProps) {
  const columns: DiceOutcomeEntry[][] = [
    DICE_TABLE.filter((e) => e.column === 0),
    DICE_TABLE.filter((e) => e.column === 1),
    DICE_TABLE.filter((e) => e.column === 2),
  ];

  const grid = (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
      {columns.map((colEntries, colIdx) => (
        <div key={colIdx} className="flex flex-col gap-1">
          {colEntries.map((entry) => {
            const isActive = activeKey === entry.key;
            const style = CATEGORY_STYLES[entry.category];
            return (
              <div
                key={entry.key}
                className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1 transition ${
                  isActive ? style.activeRow : style.row
                }`}
              >
                <div className="flex shrink-0 items-center gap-0.5">
                  <DiceFace value={entry.d1} size="xs" variant={isActive ? 'gold' : 'cream'} />
                  <DiceFace value={entry.d2} size="xs" variant={isActive ? 'gold' : 'cream'} />
                </div>
                <span
                  className={`truncate text-right text-[11px] font-bold tracking-tight ${
                    isActive ? 'text-white' : 'text-slate-200'
                  }`}
                  title={entry.label}
                >
                  {entry.label}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  if (bare) return grid;

  return (
    <div className="rounded-2xl border border-slate-800 bg-[var(--bg-surface)] p-3.5 shadow-xl">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-display text-base tracking-wider text-amber-200">
          Tabla Oficial (21 Combinaciones)
        </span>
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-300">HR</span>
          <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-emerald-300">HIT</span>
          <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-sky-300">BB</span>
          <span className="rounded bg-rose-400/20 px-1.5 py-0.5 text-rose-300">OUT</span>
        </div>
      </div>
      {grid}
    </div>
  );
}
