interface DiceFaceProps {
  value: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'cream' | 'gold' | 'dark';
  rolling?: boolean;
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const SIZE_CLASSES = {
  xs: 'w-5 h-5 rounded-[4px]',
  sm: 'w-7 h-7 rounded-md',
  md: 'w-12 h-12 rounded-xl border-b-[3px]',
  lg: 'w-16 h-16 rounded-2xl border-b-4',
};

export function DiceFace({
  value,
  size = 'md',
  variant = 'cream',
  rolling = false,
}: DiceFaceProps) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];

  const bgClass =
    variant === 'gold'
      ? 'bg-gradient-to-br from-amber-200 via-amber-400 to-amber-500 border-amber-200 border-b-amber-700 text-slate-950 shadow-[0_6px_14px_rgba(245,158,11,0.35),inset_0_1px_1px_rgba(255,255,255,0.65)]'
      : variant === 'dark'
        ? 'bg-slate-900 border-slate-600 border-b-slate-950 text-amber-300'
        : 'bg-gradient-to-br from-[#ffffff] via-[#f6ecda] to-[#dec8a2] border-amber-50/90 border-b-[#b89f74] text-slate-900 shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.85)]';

  const pipRadius = size === 'xs' ? 9.5 : size === 'sm' ? 9 : 8.5;

  return (
    <div
      className={`relative inline-flex items-center justify-center border select-none ${SIZE_CLASSES[size]} ${bgClass} ${
        rolling ? 'animate-dice-tumble' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={`Dado ${value}`}>
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={pipRadius}
            fill={value === 1 && variant === 'cream' ? '#b91c1c' : 'currentColor'}
          />
        ))}
      </svg>
    </div>
  );
}
