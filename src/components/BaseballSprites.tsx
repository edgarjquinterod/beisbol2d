import type { Team } from '../types/baseball';
import { getContrastTextColor } from '../utils/colors';
import { STADIUM_GEOM, type Point } from '../utils/playChoreography';

const INK = '#090d16';

interface SpriteBaseProps {
  team: Team;
}

export function PitcherSprite({
  team,
  throws = 'R',
  animateKey,
}: SpriteBaseProps & { throws?: 'R' | 'L'; animateKey: number }) {
  const mirror = throws === 'L' ? -1 : 1;

  return (
    <g transform={`translate(${STADIUM_GEOM.MOUND.x}, ${STADIUM_GEOM.MOUND.y - 6}) scale(1.38)`}>
      <ellipse cx="0" cy="9.5" rx="9.5" ry="3.2" fill="rgba(0,0,0,0.42)" />
      <g transform={`scale(${mirror}, 1)`}>
        {/* Aura breve de lanzamiento */}
        {animateKey > 0 && (
          <circle
            key={`aura-${animateKey}`}
            cx="0"
            cy="-2"
            r="11"
            fill={team.accentColor}
            className="animate-anime-aura"
          />
        )}
        {/* Pierna de apoyo */}
        <path d="M -4 2 L -5 9 L -1.5 9 L -1 2 Z" fill="#f8fafc" stroke={INK} strokeWidth="0.9" />
        {/* Pierna con leg-kick */}
        <g transform="translate(2.5, 2)">
          <g key={`kick-${animateKey}`} className={animateKey > 0 ? 'animate-anime-leg-kick' : ''}>
            <path d="M -1.5 0 L -0.5 7 L 2.8 7 L 1.8 0 Z" fill="#e2e8f0" stroke={INK} strokeWidth="0.9" />
          </g>
        </g>

        {/* Torso + Brazo + Cabeza anime */}
        <g transform="translate(0, 2)">
          <g key={`torso-${animateKey}`} className={animateKey > 0 ? 'animate-anime-pitch-torso' : 'animate-anime-breath'}>
            <path
              d="M -6 -7.5 L 6 -7.5 L 4.6 0.5 L -4.6 0.5 Z"
              fill={team.primaryColor}
              stroke={INK}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path d="M 1 -7 L 5.5 -7 L 4.3 0 L 1 0 Z" fill="rgba(0,0,0,0.22)" />
            <line x1="0" y1="-7" x2="0" y2="0" stroke={team.accentColor} strokeWidth="1" />
            {/* Guante */}
            <circle cx="-6.5" cy="-3.5" r="2.6" fill="#78350f" stroke={INK} strokeWidth="0.9" />
            {/* Brazo de lanzar */}
            <g transform="translate(5.5, -6)">
              <g key={`arm-${animateKey}`} className={animateKey > 0 ? 'animate-anime-pitch-arm' : ''}>
                <line x1="0" y1="0" x2="4.2" y2="-4.5" stroke="#f1c7a5" strokeWidth="2.1" strokeLinecap="round" />
                <circle cx="4.5" cy="-5" r="1.7" fill="#ffffff" stroke="#ef4444" strokeWidth="0.7" />
              </g>
            </g>
            {/* Cabeza y gorra anime */}
            <circle cx="0" cy="-10.8" r="3.6" fill="#f1c7a5" stroke={INK} strokeWidth="0.9" />
            <path d="M -3.9 -11.4 Q 0 -15.6 3.9 -11.4 Z" fill={team.primaryColor} stroke={INK} strokeWidth="0.9" />
            <line x1="-1" y1="-11.4" x2="5" y2="-11" stroke={team.accentColor} strokeWidth="1.5" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </g>
  );
}

export function CatcherSprite({ team }: SpriteBaseProps) {
  return (
    <g
      transform={`translate(${STADIUM_GEOM.CATCHER_POS.x}, ${STADIUM_GEOM.CATCHER_POS.y}) scale(1.36)`}
    >
      <ellipse cx="0" cy="6.8" rx="9.8" ry="3.2" fill="rgba(0,0,0,0.44)" />
      <g className="animate-anime-breath">
        <rect
          x="-5.8"
          y="-5.5"
          width="11.6"
          height="9"
          rx="3"
          fill={team.primaryColor}
          stroke={INK}
          strokeWidth="1"
        />
        <rect x="-3.4" y="-3.8" width="6.8" height="5.6" rx="1.4" fill="#1e293b" stroke={team.accentColor} strokeWidth="0.6" />
        <circle cx="-7.8" cy="-2.5" r="3.3" fill="#78350f" stroke={INK} strokeWidth="0.9" />
        <circle cx="0" cy="-8.5" r="3.7" fill="#334155" stroke={INK} strokeWidth="1" />
        <path d="M -3.5 -9 Q 0 -13 3.5 -9 Z" fill={team.primaryColor} stroke={INK} strokeWidth="0.8" />
        <line x1="-2.2" y1="-8.2" x2="2.2" y2="-8.2" stroke="#cbd5e1" strokeWidth="0.8" />
        <line x1="0" y1="-10.2" x2="0" y2="-6.2" stroke="#cbd5e1" strokeWidth="0.8" />
      </g>
    </g>
  );
}

export function BatterSprite({
  team,
  playerNumber,
  playerName,
  bats = 'R',
  pitcherThrows = 'R',
  shouldSwing,
  animateKey,
}: SpriteBaseProps & {
  playerNumber: number;
  playerName: string;
  bats?: 'R' | 'L' | 'S';
  pitcherThrows?: 'R' | 'L';
  shouldSwing: boolean;
  animateKey: number;
}) {
  const effectiveLeft = bats === 'L' || (bats === 'S' && pitcherThrows === 'R');
  const boxX = effectiveLeft ? STADIUM_GEOM.HOME.x + 32 : STADIUM_GEOM.HOME.x - 32;
  const boxY = STADIUM_GEOM.HOME.y - 2;
  const mirror = effectiveLeft ? -1 : 1;

  return (
    <g transform={`translate(${boxX}, ${boxY}) scale(1.4)`}>
      <title>{`Al Bat: #${playerNumber} ${playerName}`}</title>
      <ellipse cx="0" cy="9.5" rx="9.8" ry="3.2" fill="rgba(0,0,0,0.44)" />
      <g transform={`scale(${mirror}, 1)`}>
        <path d="M -4.2 2 L -5.6 9 L -2.2 9 L -1.5 2 Z" fill="#e2e8f0" stroke={INK} strokeWidth="0.9" />
        <path d="M 1.5 2 L 2.8 9 L 6 9 L 4.2 2 Z" fill="#f8fafc" stroke={INK} strokeWidth="0.9" />

        <g transform="translate(0, 2)">
          <g
            key={`bswing-${animateKey}`}
            className={animateKey > 0 && shouldSwing ? 'animate-anime-swing-torso' : 'animate-anime-breath'}
          >
            <path
              d="M -5.8 -7.5 L 5.8 -7.5 L 4.5 0.5 L -4.5 0.5 Z"
              fill={team.primaryColor}
              stroke={INK}
              strokeWidth="1"
            />
            <path d="M 1 -7 L 5.3 -7 L 4.2 0 L 1 0 Z" fill="rgba(0,0,0,0.22)" />

            {/* Bat + Slash Arc */}
            <g transform="translate(2.5, -5.5)">
              <g
                key={`bat-${animateKey}`}
                className={animateKey > 0 && shouldSwing ? 'animate-anime-swing-bat' : 'animate-anime-bat-waggle'}
              >
                <line x1="0" y1="0" x2="-9.5" y2="-11.5" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
                <line x1="0" y1="0" x2="-9.5" y2="-11.5" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" />
                <line x1="-4.5" y1="-5.5" x2="-10" y2="-12" stroke="#fde68a" strokeWidth="2.9" strokeLinecap="round" />
              </g>
              {animateKey > 0 && shouldSwing && (
                <path
                  key={`arc-${animateKey}`}
                  d="M -11 -10 C 3 -14, 14 -3, 16 8 C 9 -1, 1 -7, -11 -10 Z"
                  fill="#fbbf24"
                  className="animate-anime-slash-arc"
                />
              )}
            </g>

            {/* Cabeza y casco anime */}
            <circle cx="0" cy="-10.8" r="3.7" fill="#f1c7a5" stroke={INK} strokeWidth="0.9" />
            <path
              d="M -4.2 -11.2 Q 0 -16 4.2 -11.2 L 4 -8.6 L -2.2 -8.6 Z"
              fill={team.primaryColor}
              stroke={INK}
              strokeWidth="0.9"
            />
            <line x1="1.2" y1="-11" x2="5.6" y2="-10.5" stroke={team.accentColor} strokeWidth="1.5" strokeLinecap="round" />
          </g>
        </g>
      </g>
      <rect
        x={effectiveLeft ? 5 : -16}
        y="-4"
        width="11"
        height="8"
        rx="2.5"
        fill="#081322"
        stroke={team.accentColor}
        strokeWidth="0.8"
      />
      <text
        x={effectiveLeft ? 10.5 : -10.5}
        y="2"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="6.2"
        fontWeight="800"
      >
        {playerNumber}
      </text>
    </g>
  );
}

export function FielderSprite({
  x,
  y,
  team,
  isMoving = false,
  facingLeft = false,
  isPrimary = false,
  roleLabel,
  delay = '0s',
}: SpriteBaseProps & {
  x: number;
  y: number;
  isMoving?: boolean;
  facingLeft?: boolean;
  isPrimary?: boolean;
  roleLabel?: string;
  delay?: string;
}) {
  const mirror = facingLeft ? -1 : 1;

  return (
    <g
      style={{
        transform: `translate(${x}px, ${y}px)`,
        transition: isMoving
          ? 'transform 0.54s cubic-bezier(0.22, 0.85, 0.36, 1)'
          : 'transform 0.72s ease-in-out',
      }}
    >
      {roleLabel && <title>{roleLabel}</title>}
      <g transform="scale(1.36)">
        <ellipse cx="0" cy="8.5" rx="7.8" ry="2.7" fill="rgba(0,0,0,0.38)" />
        {isMoving && (
          <circle
            cx={facingLeft ? 4 : -4}
            cy="8.5"
            r="6"
            fill="rgba(253, 230, 138, 0.32)"
            className="animate-dust-puff"
          />
        )}
        {isPrimary && isMoving && (
          <circle
            cx="0"
            cy="7"
            r="10.5"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1"
            opacity="0.78"
          />
        )}
        <g transform={`scale(${mirror}, 1)`}>
          <g
            className={isMoving ? 'animate-anime-run-body' : 'animate-fielder-ready'}
            style={isMoving ? undefined : { animationDelay: delay }}
          >
            {/* Piernas con ciclo real de zancada al correr */}
            <g transform="translate(-2, 2)">
              <g className={isMoving ? 'animate-anime-run-leg-a' : ''}>
                <line x1="0" y1="0" x2="-1.2" y2="6.2" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </g>
            <g transform="translate(2, 2)">
              <g className={isMoving ? 'animate-anime-run-leg-b' : ''}>
                <line x1="0" y1="0" x2="1.2" y2="6.2" stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </g>
            <path
              d="M -5 -4.8 L 5 -4.8 L 4 2.5 L -4 2.5 Z"
              fill={team.primaryColor}
              stroke={INK}
              strokeWidth="0.95"
            />
            <path d="M 0.8 -4.5 L 4.5 -4.5 L 3.7 2.2 L 0.8 2.2 Z" fill="rgba(0,0,0,0.22)" />
            <circle cx="-5.8" cy="-1.2" r="2.4" fill="#78350f" stroke={INK} strokeWidth="0.8" />
            <circle cx="0" cy="-7.8" r="3.2" fill="#f1c7a5" stroke={INK} strokeWidth="0.85" />
            <path d="M -3.5 -8.3 Q 0 -12 3.5 -8.3 Z" fill={team.primaryColor} stroke={INK} strokeWidth="0.85" />
            <line
              x1="-1"
              y1="-8.2"
              x2="4.2"
              y2="-7.9"
              stroke={team.accentColor}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
        </g>
      </g>
    </g>
  );
}

export function RunnerSprite({
  x,
  y,
  waypoints,
  team,
  playerNumber,
  playerName,
  baseLabel,
}: SpriteBaseProps & {
  x: number;
  y: number;
  waypoints?: Point[];
  playerNumber: number;
  playerName: string;
  baseLabel: string;
}) {
  const badgeTextColor = getContrastTextColor(team.primaryColor);
  const hasPath = Boolean(waypoints && waypoints.length > 1);
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const relPath =
    hasPath && waypoints
      ? waypoints
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x - x} ${pt.y - y}`)
          .join(' ')
      : '';

  return (
    <g transform={`translate(${x}, ${y - 6})`}>
      <title>{`${baseLabel}: #${playerNumber} ${playerName}`}</title>
      <g>
        {hasPath && !prefersReduced && (
          <animateMotion
            path={relPath}
            dur={`${Math.min(0.95, 0.36 * (waypoints!.length - 1))}s`}
            fill="freeze"
            calcMode="linear"
          />
        )}
        <g transform="scale(1.4)" className={hasPath ? '' : 'animate-runner-pop'}>
          <circle
            cx="0"
            cy="9"
            r="9"
            fill="rgba(253, 230, 138, 0.35)"
            className="animate-dust-puff"
          />
          <ellipse cx="0" cy="10" rx="9.5" ry="3.2" fill="rgba(0,0,0,0.44)" />

          <g className={hasPath ? 'animate-anime-run-body' : 'animate-anime-breath'}>
            {/* Piernas con zancada anime */}
            <g transform="translate(-2, 2)">
              <g className={hasPath ? 'animate-anime-run-leg-a' : ''}>
                <line x1="0" y1="0" x2="-3.5" y2="7" stroke="#e2e8f0" strokeWidth="2.8" strokeLinecap="round" />
              </g>
            </g>
            <g transform="translate(2, 2)">
              <g className={hasPath ? 'animate-anime-run-leg-b' : ''}>
                <line x1="0" y1="0" x2="3.8" y2="6.5" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" />
              </g>
            </g>
            <path
              d="M -5.6 -5.2 L 5.6 -5.2 L 4.5 3 L -4.5 3 Z"
              fill={team.primaryColor}
              stroke={INK}
              strokeWidth="1"
            />
            <path d="M 1 -4.8 L 5.2 -4.8 L 4.2 2.8 L 1 2.8 Z" fill="rgba(0,0,0,0.22)" />
            <circle cx="0.5" cy="-8.6" r="3.6" fill="#f1c7a5" stroke={INK} strokeWidth="0.9" />
            <path
              d="M -3.5 -9.1 Q 0.5 -13.8 4.5 -9.1 Z"
              fill={team.primaryColor}
              stroke={INK}
              strokeWidth="0.95"
            />
            <line x1="0.5" y1="-9" x2="5.2" y2="-8.6" stroke={team.accentColor} strokeWidth="1.4" strokeLinecap="round" />
          </g>

          <rect
            x="-11"
            y="-20"
            width="22"
            height="10"
            rx="4.5"
            fill={team.primaryColor}
            stroke={team.accentColor}
            strokeWidth="1.1"
          />
          <text
            x="0"
            y="-12.5"
            textAnchor="middle"
            fill={badgeTextColor}
            fontSize="7.2"
            fontWeight="800"
          >
            #{playerNumber}
          </text>
        </g>
      </g>
    </g>
  );
}
