import { Flame, Sparkles, Trophy, Zap } from 'lucide-react';

export interface AnimeCutInEvent {
  id: number;
  label: string;
  sublabel?: string;
  tone: 'perfect' | 'hr' | 'strikeout' | 'walkoff';
  accentColor: string;
  primaryColor: string;
}

interface AnimeCutInProps {
  event: AnimeCutInEvent | null;
}

const SPEED_LINES: { x1: number; y1: number; x2: number; y2: number; width: number }[] = [
  { x1: 0, y1: 14, x2: 240, y2: 14, width: 2.5 },
  { x1: 45, y1: 28, x2: 330, y2: 28, width: 1.5 },
  { x1: 120, y1: 88, x2: 520, y2: 88, width: 2 },
  { x1: 680, y1: 18, x2: 990, y2: 18, width: 2.5 },
  { x1: 740, y1: 74, x2: 1000, y2: 74, width: 1.8 },
  { x1: 590, y1: 96, x2: 960, y2: 96, width: 2.8 },
];

/**
 * Banner cinético estilo anime deportivo que cruza brevemente la pantalla en momentos clave
 * (Contacto Perfecto-Perfecto, Jonrón, Ponche, Walk-Off).
 */
export function AnimeCutIn({ event }: AnimeCutInProps) {
  if (!event) return null;

  const badgeIcon =
    event.tone === 'hr' ? (
      <Flame className="h-7 w-7 text-amber-300" />
    ) : event.tone === 'walkoff' ? (
      <Trophy className="h-7 w-7 text-amber-300" />
    ) : event.tone === 'strikeout' ? (
      <Zap className="h-7 w-7 text-sky-300" />
    ) : (
      <Sparkles className="h-7 w-7 text-amber-200" />
    );

  const ringColor =
    event.tone === 'strikeout'
      ? '#38bdf8'
      : event.tone === 'hr' || event.tone === 'walkoff'
        ? '#fbbf24'
        : '#f43f5e';

  return (
    <div
      key={event.id}
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-[22%] z-30 flex justify-center overflow-hidden px-4"
    >
      <div
        className="animate-anime-cutin relative w-full max-w-2xl overflow-hidden border-y-2 py-3 shadow-[0_14px_45px_rgba(0,0,0,0.72)]"
        style={{
          borderColor: ringColor,
          background: `linear-gradient(100deg, #040914f2 0%, ${event.primaryColor}ee 48%, #040914f2 100%)`,
        }}
      >
        {/* Líneas cinéticas manga de fondo */}
        <svg
          viewBox="0 0 1000 110"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full opacity-45"
        >
          {SPEED_LINES.map((ln, idx) => (
            <line
              key={idx}
              x1={ln.x1}
              y1={ln.y1}
              x2={ln.x2}
              y2={ln.y2}
              stroke={ringColor}
              strokeWidth={ln.width}
              strokeLinecap="round"
            />
          ))}
        </svg>

        <div className="relative flex items-center justify-center gap-2.5 px-3 sm:gap-3 sm:px-6">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-slate-950/65 sm:h-11 sm:w-11">
            {badgeIcon}
          </div>
          <div className="min-w-0 text-center">
            <div
              className="font-display text-2xl leading-none tracking-[0.06em] text-white sm:text-4xl sm:tracking-[0.08em]"
              style={{
                textShadow: `0 3px 0 #070b14, 0 0 18px ${ringColor}aa`,
              }}
            >
              {event.label}
            </div>
            {event.sublabel && (
              <div className="font-mono-stats mt-1 truncate text-[11px] font-extrabold tracking-wider text-amber-200 uppercase sm:text-xs sm:tracking-widest">
                {event.sublabel}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
