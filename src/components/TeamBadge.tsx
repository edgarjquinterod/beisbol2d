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
      <svg viewBox="0 0 48 48" className="h-[76%] w-[76%]" aria-hidden="true">
        {team.emblem === 'taco' && (
          <g>
            <path d="M9 30 Q24 12 39 30 Z" fill="#FDE047" stroke="#090D16" strokeWidth="2" strokeLinejoin="round" />
            <path d="M12 27 Q18 22 24 26 Q30 22 36 27" fill="none" stroke="#22C55E" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="19" cy="24" r="2" fill="#EF4444" />
            <circle cx="29" cy="24" r="2" fill="#EF4444" />
            <circle cx="24" cy="21" r="1.8" fill="#FB923C" />
          </g>
        )}
        {team.emblem === 'cactus' && (
          <g>
            <rect x="20" y="10" width="8" height="27" rx="4" fill="#4ADE80" stroke="#052E16" strokeWidth="2" />
            <path d="M20 24 H14 Q11 24 11 20 V16" fill="none" stroke="#4ADE80" strokeWidth="5" strokeLinecap="round" />
            <path d="M28 21 H34 Q37 21 37 17 V13" fill="none" stroke="#4ADE80" strokeWidth="5" strokeLinecap="round" />
            <circle cx="24" cy="9" r="3" fill="#FDE047" />
          </g>
        )}
        {team.emblem === 'shark' && (
          <g>
            <path d="M11 33 Q24 27 37 33" fill="none" stroke="#7DD3FC" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M14 31 Q18 14 31 11 Q26 22 32 31 Z" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="22" cy="21" r="1.8" fill="#0F172A" />
          </g>
        )}
        {team.emblem === 'coyote' && (
          <g>
            <polygon points="13,12 20,19 28,19 35,12 34,29 24,37 14,29" fill="#FDE68A" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="18,22 22,24 18,26" fill="#0F172A" />
            <polygon points="30,22 26,24 30,26" fill="#0F172A" />
            <polygon points="22,30 26,30 24,33" fill="#B91C1C" />
          </g>
        )}
        {team.emblem === 'volcano' && (
          <g>
            <polygon points="9,36 18,19 30,19 39,36" fill="#334155" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
            <path d="M18 19 L21 24 L24 20 L27 24 L30 19 Z" fill="#FB923C" />
            <circle cx="24" cy="12" r="3.5" fill="#FACC15" />
            <circle cx="17" cy="14" r="2.2" fill="#FB923C" />
            <circle cx="31" cy="14" r="2.2" fill="#FB923C" />
          </g>
        )}
        {team.emblem === 'chili' && (
          <g>
            <path d="M17 15 Q34 16 32 35 Q20 35 15 21 Z" fill="#EF4444" stroke="#111827" strokeWidth="2" strokeLinejoin="round" />
            <path d="M17 15 Q13 10 10 12" fill="none" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" />
            <circle cx="22" cy="22" r="1.8" fill="#FEF2F2" />
          </g>
        )}
        {team.emblem === 'bolt' && (
          <g>
            <polygon points="26,8 13,26 23,26 20,40 35,21 25,21" fill="#FACC15" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          </g>
        )}
        {team.emblem === 'pirate' && (
          <g>
            <line x1="12" y1="35" x2="36" y2="14" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
            <line x1="12" y1="14" x2="36" y2="35" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
            <circle cx="24" cy="23" r="8.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
            <circle cx="21" cy="22" r="1.8" fill="#0F172A" />
            <circle cx="27" cy="22" r="1.8" fill="#EF4444" />
          </g>
        )}
        {team.emblem === 'bull' && (
          <g>
            <path d="M10 15 Q10 23 18 22 M38 15 Q38 23 30 22" fill="none" stroke="#FEF3C7" strokeWidth="3.2" strokeLinecap="round" />
            <polygon points="16,19 32,19 29,34 24,37 19,34" fill="#9A3412" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="24" cy="34" r="3" fill="none" stroke="#FACC15" strokeWidth="2" />
          </g>
        )}
        {team.emblem === 'raccoon' && (
          <g>
            <polygon points="12,15 19,18 29,18 36,15 34,31 24,36 14,31" fill="#CBD5E1" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
            <rect x="14" y="21" width="20" height="6" rx="3" fill="#1E1B4B" />
            <circle cx="19" cy="24" r="1.7" fill="#FDE047" />
            <circle cx="29" cy="24" r="1.7" fill="#FDE047" />
            <circle cx="24" cy="31" r="2" fill="#0F172A" />
          </g>
        )}
      </svg>
    </div>
  );
}
