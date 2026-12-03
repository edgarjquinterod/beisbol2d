import type { Team } from '../types/baseball';

interface TeamBadgeProps {
  team: Team;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 24,
  sm: 34,
  md: 48,
  lg: 68,
};

export function TeamBadge({ team, size = 'md', className = '' }: TeamBadgeProps) {
  const px = SIZE_MAP[size];

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full shadow-md select-none ${className}`}
      style={{
        width: px,
        height: px,
        background: `radial-gradient(circle at 30% 25%, ${team.accentColor}44, ${team.primaryColor})`,
        border: `2px solid ${team.accentColor}`,
      }}
      title={team.name}
    >
      <svg viewBox="0 0 48 48" className="h-[74%] w-[74%]" aria-hidden="true">
        {team.emblem === 'orange' && (
          <g>
            <circle cx="24" cy="26" r="14" fill="#FB923C" stroke="#FFF7ED" strokeWidth="2.5" />
            <path d="M24 12 C27 6, 33 7, 31 13 Z" fill="#22C55E" />
            <circle cx="19" cy="23" r="1.5" fill="#FFF7ED" />
            <circle cx="28" cy="29" r="1.5" fill="#FFF7ED" />
          </g>
        )}
        {team.emblem === 'tomato' && (
          <g>
            <circle cx="24" cy="26" r="13.5" fill="#EF4444" stroke="#FEF2F2" strokeWidth="2.5" />
            <path d="M18 14 L24 9 L30 14 L26 16 L24 13 L22 16 Z" fill="#22C55E" />
            <path d="M17 26 Q24 33 31 26" stroke="#FEF2F2" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}
        {team.emblem === 'archer' && (
          <g>
            <path d="M14 34 Q28 24 14 14" stroke="#F8FAFC" strokeWidth="3" fill="none" strokeLinecap="round" />
            <line x1="12" y1="24" x2="36" y2="24" stroke="#FBBF24" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="37,24 31,20 31,28" fill="#FBBF24" />
          </g>
        )}
        {team.emblem === 'deer' && (
          <g>
            <path d="M15 11 L19 19 M15 15 L12 12 M33 11 L29 19 M33 15 L36 12" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
            <polygon points="18,19 30,19 24,36" fill="#F8FAFC" stroke="#7F1D1D" strokeWidth="1.5" />
            <circle cx="24" cy="34" r="2.2" fill="#EF4444" />
          </g>
        )}
        {team.emblem === 'horse' && (
          <g>
            <circle cx="24" cy="24" r="14" fill="none" stroke="#FACC15" strokeWidth="3" />
            <path d="M15 28 L24 14 L33 28 Z" fill="#FACC15" />
            <circle cx="24" cy="23" r="3" fill="#0F172A" />
          </g>
        )}
        {team.emblem === 'cane' && (
          <g>
            <line x1="18" y1="36" x2="18" y2="12" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
            <line x1="28" y1="36" x2="28" y2="14" stroke="#86EFAC" strokeWidth="4" strokeLinecap="round" />
            <line x1="14" y1="20" x2="32" y2="20" stroke="#14532D" strokeWidth="2" />
            <line x1="14" y1="28" x2="32" y2="28" stroke="#14532D" strokeWidth="2" />
          </g>
        )}
        {team.emblem === 'eagle' && (
          <g>
            <path d="M10 20 L24 14 L38 20 L31 32 L24 27 L17 32 Z" fill="#F8FAFC" stroke="#F59E0B" strokeWidth="2" />
            <polygon points="24,20 27,25 21,25" fill="#F59E0B" />
          </g>
        )}
        {team.emblem === 'cotton' && (
          <g>
            <circle cx="19" cy="23" r="7" fill="#F8FAFC" />
            <circle cx="29" cy="23" r="7" fill="#F8FAFC" />
            <circle cx="24" cy="17" r="7" fill="#FFFFFF" />
            <path d="M17 32 L24 28 L31 32 L24 37 Z" fill="#38BDF8" />
          </g>
        )}
        {team.emblem === 'jaguar' && (
          <g>
            <polygon points="14,14 20,18 28,18 34,14 33,30 24,36 15,30" fill="#F59E0B" stroke="#0F172A" strokeWidth="2" />
            <circle cx="20" cy="24" r="2.2" fill="#38BDF8" />
            <circle cx="28" cy="24" r="2.2" fill="#38BDF8" />
            <polygon points="22,29 26,29 24,32" fill="#0F172A" />
          </g>
        )}
        {team.emblem === 'tribe' && (
          <g>
            <path d="M12 31 L24 12 L36 31 Z" fill="none" stroke="#FDA4AF" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M18 31 L24 20 L30 31 Z" fill="#FFF1F2" />
            <circle cx="24" cy="12" r="2.5" fill="#FDE047" />
          </g>
        )}
      </svg>
    </div>
  );
}
