import { JOKER_CATALOG, TACTICAL_CARD_TEMPLATES } from '../data/cardDeck';
import { getRemainingCardCounts } from '../engine/cardEngine';
import type { CardGameState } from '../types/baseball';

interface CardDeckGuidePanelProps {
  cardState?: CardGameState;
  bare?: boolean;
}

export function CardDeckGuidePanel({ cardState, bare = false }: CardDeckGuidePanelProps) {
  const counts = cardState ? getRemainingCardCounts(cardState) : null;

  const content = (
    <div className="flex flex-col gap-3 text-xs">
      {/* Contador en vivo del mazo si estamos en partido */}
      {counts ? (
        <div className="rounded-xl border border-amber-400/30 bg-[var(--bg-base)]/90 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-base tracking-wide text-amber-300">
              Cartas Restantes en Mazo
            </span>
            <span className="font-mono-stats rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
              {counts.total}/{counts.maxTotal}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
            <div className="flex justify-between rounded-lg bg-amber-500/10 px-2 py-1 text-amber-200">
              <span>💥 Jonrón</span>
              <strong className="font-mono-stats">{counts.hr}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-200">
              <span>⚡ Extra-bases</span>
              <strong className="font-mono-stats">{counts.extraBase}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-200">
              <span>🏏 Sencillos</span>
              <strong className="font-mono-stats">{counts.singles}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-sky-500/10 px-2 py-1 text-sky-200">
              <span>🚶 Bases</span>
              <strong className="font-mono-stats">{counts.walks}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-rose-500/10 px-2 py-1 text-rose-200">
              <span>⚾ Outs</span>
              <strong className="font-mono-stats">{counts.outs}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-indigo-500/10 px-2 py-1 text-indigo-200">
              <span>🙈 Eventos</span>
              <strong className="font-mono-stats">{counts.events}</strong>
            </div>
            <div className="col-span-2 flex justify-between rounded-lg bg-fuchsia-500/15 px-2 py-1 text-fuchsia-200 sm:col-span-3">
              <span>🃏 Jokers Chuscos</span>
              <strong className="font-mono-stats">{counts.jokers}</strong>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-400/30 bg-[var(--bg-base)]/90 p-3 text-[11px] text-slate-300">
          <strong className="text-amber-300">Composición del Mazo (56 cartas):</strong> 42 jugadas
          clásicas (3 HR, 2 3B, 5 2B, 7 1B, 5 BB, 7 SO, 4 GO, 4 FO, 2 PO, 2 DP, 1 SF) + 6 eventos
          especiales (ERR, HBP, WP) + 8 Jokers chuscos. Se rebaraja automáticamente al agotarse.
        </div>
      )}

      {/* Catálogo de 8 Jokers */}
      <div>
        <div className="font-display mb-1.5 text-base tracking-wide text-fuchsia-300">
          8 Jokers Chuscos del Barrio
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {JOKER_CATALOG.map((j) => (
            <div
              key={j.templateId}
              className="rounded-xl border border-fuchsia-400/25 bg-fuchsia-950/20 px-2.5 py-2"
            >
              <div className="text-[11px] font-extrabold text-fuchsia-200">
                {j.emoji} {j.title}
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-slate-300">{j.subtitle}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Catálogo de 8 Tácticas */}
      <div>
        <div className="font-display mb-1.5 text-base tracking-wide text-sky-300">
          8 Cartas Tácticas (Mano de 3 • +1 por Entrada)
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {TACTICAL_CARD_TEMPLATES.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl border px-2.5 py-2 ${
                t.side === 'offense'
                  ? 'border-amber-400/25 bg-amber-950/20'
                  : 'border-sky-400/25 bg-sky-950/20'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                <span className={t.side === 'offense' ? 'text-amber-200' : 'text-sky-200'}>
                  {t.emoji} {t.title}
                </span>
                <span className="rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] text-slate-300 uppercase">
                  {t.side === 'offense' ? 'Ataque' : 'Defensa'}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-slate-300">{t.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (bare) return content;

  return (
    <div className="rounded-2xl border border-slate-800 bg-[var(--bg-surface)] p-4 shadow-xl">
      {content}
    </div>
  );
}
