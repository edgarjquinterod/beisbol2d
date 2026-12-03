import type { SwingType, Team } from '../types/baseball';
import { useTeamSprite } from '../utils/spriteTint';

export type PitcherAnimPhase = 'idle' | 'windup' | 'flight' | 'resolved';
export type BatterAnimPhase = 'idle' | 'load' | 'swing';

const PITCHER_SET_URL = '/art/sprites/pitcher-set.png';
const PITCHER_THROW_URL = '/art/sprites/pitcher-throw.png';
const BATTER_STANCE_URL = '/art/sprites/batter-stance.png';
const BATTER_SWING_URL = '/art/sprites/batter-swing.png';
const CATCHER_CROUCH_URL = '/art/sprites/catcher-crouch.png';

interface AnimePitcherProps {
  team: Team;
  throws: 'R' | 'L';
  phase: PitcherAnimPhase;
  moundX?: number;
  moundY?: number;
}

/**
 * Pitcher con sprite anime de estudio retintado al color del equipo LMP,
 * plantado proporcionalmente sobre el caucho de la lomita.
 */
export function AnimeShowPitcher({
  team,
  throws,
  phase,
  moundX = 500,
  moundY = 326,
}: AnimePitcherProps) {
  const mirror = throws === 'L' ? -1 : 1;
  const windingUp = phase === 'windup';
  const throwing = phase === 'flight';

  const setSprite = useTeamSprite(PITCHER_SET_URL, team.primaryColor);
  const throwSprite = useTeamSprite(PITCHER_THROW_URL, team.primaryColor);
  const spriteHref = throwing ? throwSprite : setSprite;

  // Relacion real: set = 524x1103 (~0.475), throw = 615x1060 (~0.580)
  const height = 90;
  const width = throwing ? 52 : 43;

  return (
    <g transform={`translate(${moundX}, ${moundY})`}>
      {/* Sombra proyectada sobre la arcilla de la lomita */}
      <ellipse cx="0" cy="2" rx="22" ry="5" fill="rgba(4, 10, 20, 0.52)" />

      {/* Aura cinética anime al armar el lanzamiento */}
      {windingUp && (
        <g className="animate-anime-aura">
          <ellipse cx="0" cy="-46" rx="26" ry="38" fill={team.accentColor} opacity="0.22" />
          <path
            d="M -22 -14 Q -30 -52 0 -86 Q 30 -52 22 -14"
            fill="none"
            stroke={team.accentColor}
            strokeWidth="2"
            strokeDasharray="5 3"
          />
        </g>
      )}

      <g transform={`scale(${mirror}, 1)`}>
        <g
          className={
            windingUp
              ? 'animate-anime-pitch-torso'
              : throwing
                ? 'animate-anime-pitch-release'
                : 'animate-anime-breath'
          }
        >
          <image
            href={spriteHref}
            x={-width / 2}
            y={-height}
            width={width}
            height={height}
            preserveAspectRatio="xMidYMax meet"
          />
        </g>
      </g>
    </g>
  );
}

interface AnimeBatterProps {
  team: Team;
  playerNumber: number;
  standsLeft: boolean;
  phase: BatterAnimPhase;
  swingType: SwingType;
  baseY?: number;
}

/**
 * Bateador con sprite anime de estudio en escala héroe MLB The Show (~238px de estatura)
 * en perspectiva 3/4 detrás del receptor, con retinte automático del uniforme y arco cinético en el swing.
 */
export function AnimeShowBatter({
  team,
  playerNumber,
  standsLeft,
  phase,
  swingType,
  baseY = 532,
}: AnimeBatterProps) {
  const batterX = standsLeft ? 632 : 368;
  const mirror = standsLeft ? -1 : 1;
  const swinging = phase === 'swing';
  const loading = phase === 'load';

  const stanceSprite = useTeamSprite(BATTER_STANCE_URL, team.primaryColor);
  const swingSprite = useTeamSprite(BATTER_SWING_URL, team.primaryColor);

  const slashColor =
    swingType === 'power'
      ? '#fb7185'
      : swingType === 'contact'
        ? '#38bdf8'
        : swingType === 'bunt'
          ? '#34d399'
          : '#fbbf24';

  const slashGlow = swingType === 'power' ? '#fde047' : '#ffffff';

  // Relacion real: stance = 427x1346 (casco en ~88.7% -> 268px totales = ~238px estatura),
  // swing = 867x961 (casco en borde superior -> 226px alto por flexión de piernas al hacer swing).
  const imgW = swinging ? 204 : 85;
  const imgH = swinging ? 226 : 268;
  const imgX = swinging ? -54 : -48;

  return (
    <g transform={`translate(${batterX}, ${baseY})`}>
      {/* Sombra bajo los spikes dentro de la caja de bateo */}
      <ellipse cx={swinging ? 12 : 4} cy="4" rx={swinging ? 46 : 32} ry="9" fill="rgba(4, 10, 20, 0.56)" />

      <g transform={`scale(${mirror}, 1)`}>
        <g className={loading ? 'animate-anime-batter-load' : !swinging ? 'animate-anime-breath' : ''}>
          <image
            href={swinging ? swingSprite : stanceSprite}
            x={imgX}
            y={-imgH}
            width={imgW}
            height={imgH}
            preserveAspectRatio="xMidYMax meet"
          />
          {/* Dorsal sutil del jugador centrado en la espalda */}
          <g
            transform={`translate(${swinging ? -6 : -4}, ${swinging ? -148 : -158})${
              standsLeft ? ' scale(-1, 1)' : ''
            }`}
          >
            <text
              x="0"
              y="0"
              textAnchor="middle"
              fill="rgba(255, 255, 255, 0.92)"
              fontSize="14"
              fontWeight="900"
              fontFamily="Bebas Neue, sans-serif"
              letterSpacing="1"
              stroke="#070b14"
              strokeWidth="0.9"
              style={{ pointerEvents: 'none' }}
            >
              {playerNumber}
            </text>
          </g>
        </g>

        {/* Arco Luminoso Anime al hacer Swing */}
        {swinging && (
          <g transform="translate(98, -142)" className="animate-anime-slash-arc" style={{ pointerEvents: 'none' }}>
            <path
              d="M -42 -42 C 26 -58, 96 -12, 104 38 C 66 -4, 12 -30, -42 -42 Z"
              fill={slashColor}
              opacity="0.82"
            />
            <path
              d="M -32 -38 C 24 -50, 84 -10, 92 28 C 58 -4, 10 -26, -32 -38 Z"
              fill={slashGlow}
              opacity="0.72"
            />
          </g>
        )}
      </g>
    </g>
  );
}

interface AnimeCatcherProps {
  team: Team;
  targetPxX: number;
  targetPxY: number;
  receiving: boolean;
  baseY?: number;
}

/**
 * Receptor agachado translúcido detrás de Home Plate (encuadre clásico MLB The Show)
 * utilizando el sprite anime retintado al uniforme del equipo defensivo.
 */
export function AnimeShowCatcher({
  team,
  targetPxX,
  receiving,
  baseY = 556,
}: AnimeCatcherProps) {
  const catcherSprite = useTeamSprite(CATCHER_CROUCH_URL, team.primaryColor);
  const shiftX = Math.max(-18, Math.min(18, (targetPxX - 500) * 0.35));
  const width = receiving ? 124 : 118;
  const height = receiving ? 156 : 150;

  return (
    <g
      transform={`translate(${500 + shiftX}, ${baseY})`}
      opacity="0.34"
      style={{ pointerEvents: 'none' }}
    >
      <ellipse cx="0" cy="-2" rx="44" ry="8" fill="rgba(4, 10, 20, 0.55)" />
      <image
        href={catcherSprite}
        x={-width / 2}
        y={-height}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMax meet"
      />
    </g>
  );
}
