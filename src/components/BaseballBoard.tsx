import { useEffect, useMemo, useRef, useState } from 'react';
import { getTeamById } from '../data/leagueTeams';
import {
  getCurrentBatter,
  getEffectiveOutcomeLabel,
  getKeySituation,
} from '../engine/gameEngine';
import { useViewportMode } from '../hooks/useViewportMode';
import type { GameState } from '../types/baseball';
import {
  buildPlayChoreography,
  buildRunnerWaypoints,
  FIELDER_HOME_POSITIONS,
  FIELDER_ROLES,
  STADIUM_GEOM,
  STADIUM_VIEWBOX,
  type FielderRole,
  type Point,
} from '../utils/playChoreography';
import type { VendorShoutEvent } from '../utils/sound';
import {
  BatterSprite,
  CatcherSprite,
  FielderSprite,
  PitcherSprite,
  RunnerSprite,
} from './BaseballSprites';
import { TeamBadge } from './TeamBadge';

interface BaseballBoardProps {
  game: GameState;
  playPulseKey: number;
  vendorShout?: VendorShoutEvent | null;
  cartoonMode?: boolean;
  onOpenBoxScore?: () => void;
  onBoardPointerDown?: () => void;
}

interface CrowdPerson {
  x: number;
  y: number;
  palette: 'home' | 'away' | 'neutral';
  skinColor: string;
  hasPennant?: boolean;
}

const SKIN_TONES = ['#e2c3a4', '#c9976f', '#f0d5b8', '#a6734e'];

function quadBezierPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function buildCurvedCrowd(
  tStart: number,
  tEnd: number,
  rows: number,
  countPerRow: number,
  awayModSeed: number,
): CrowdPerson[] {
  const people: CrowdPerson[] = [];
  for (let r = 0; r < rows; r++) {
    const yLift = 18 + r * 17;
    const p0 = { x: 152, y: 344 - yLift };
    const p1 = { x: 600, y: 56 - yLift };
    const p2 = { x: 1048, y: 344 - yLift };
    for (let i = 0; i < countPerRow; i++) {
      const frac = countPerRow === 1 ? 0.5 : i / (countPerRow - 1);
      const stagger = r % 2 === 1 ? 0.012 : 0;
      const t = Math.min(0.98, Math.max(0.02, tStart + (tEnd - tStart) * frac + stagger));
      const pt = quadBezierPoint(p0, p1, p2, t);
      const mod = (i + r * 3 + awayModSeed) % 7;
      const palette: CrowdPerson['palette'] =
        mod === 0 || mod === 2 || mod === 5
          ? 'home'
          : mod === 3
            ? 'away'
            : 'neutral';
      people.push({
        x: pt.x,
        y: pt.y,
        palette,
        skinColor: SKIN_TONES[(i + r * 2) % SKIN_TONES.length],
        hasPennant: (i + r) % 7 === 0,
      });
    }
  }
  return people;
}

const LEFT_CROWD = buildCurvedCrowd(0.03, 0.36, 4, 15, 0);
const RIGHT_CROWD = buildCurvedCrowd(0.64, 0.97, 4, 15, 2);

const STARS: [number, number, number][] = [
  [85, 34, 1.3],
  [148, 62, 1.0],
  [214, 30, 1.4],
  [292, 46, 0.9],
  [380, 24, 1.2],
  [820, 24, 1.2],
  [908, 44, 0.9],
  [988, 32, 1.4],
  [1058, 66, 1.0],
  [1124, 36, 1.3],
];

const CAMERA_FLASHES: [number, number, string][] = [
  [208, 282, '0.4s'],
  [298, 224, '1.9s'],
  [386, 192, '3.2s'],
  [814, 192, '1.1s'],
  [904, 224, '2.7s'],
  [994, 282, '0.8s'],
];

const FIREWORK_RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

const ROLE_TITLES: Record<FielderRole, string> = {
  LF: 'Jardinero Izquierdo (LF)',
  CF: 'Jardinero Central (CF)',
  RF: 'Jardinero Derecho (RF)',
  '3B': 'Tercera Base (3B)',
  SS: 'Parador en Corto (SS)',
  '2B': 'Segunda Base (2B)',
  '1B': 'Primera Base (1B)',
};

export function BaseballBoard({
  game,
  playPulseKey,
  vendorShout,
  cartoonMode = false,
  onOpenBoxScore,
  onBoardPointerDown,
}: BaseballBoardProps) {
  const viewport = useViewportMode();
  const [swingActive, setSwingActive] = useState(false);
  const [fielderPhase, setFielderPhase] = useState<'idle' | 'chase'>('idle');
  const [impactVisible, setImpactVisible] = useState(false);

  const ballGroupRef = useRef<SVGGElement | null>(null);
  const ballShadowRef = useRef<SVGEllipseElement | null>(null);
  const ballBodyRef = useRef<SVGGElement | null>(null);
  const ballTrailRef = useRef<SVGPathElement | null>(null);

  const lastPlay = game.lastPlay;

  const choreography = useMemo(() => {
    if (!lastPlay || playPulseKey <= 0) return null;
    return buildPlayChoreography(lastPlay, game.lastBallLanding, cartoonMode);
  }, [lastPlay, playPulseKey, game.lastBallLanding, cartoonMode]);

  useEffect(() => {
    if (!choreography || playPulseKey <= 0) {
      setSwingActive(false);
      setFielderPhase('idle');
      setImpactVisible(false);
      return;
    }

    setSwingActive(true);
    setFielderPhase('chase');
    setImpactVisible(false);

    const swingTimer = window.setTimeout(() => setSwingActive(false), cartoonMode ? 725 : 580);
    const impactTimer = choreography.impactPoint
      ? window.setTimeout(() => setImpactVisible(true), choreography.impactMs)
      : null;
    const returnTimer = window.setTimeout(
      () => setFielderPhase('idle'),
      choreography.totalDurationMs + (cartoonMode ? 420 : 320),
    );

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTime = performance.now();

    const hideBall = () => {
      if (ballGroupRef.current) ballGroupRef.current.style.opacity = '0';
      if (ballTrailRef.current) ballTrailRef.current.style.opacity = '0';
    };

    if (prefersReduced) {
      hideBall();
    } else {
      const animateFrame = (now: number) => {
        const elapsed = now - startTime;
        if (elapsed > choreography.totalDurationMs) {
          hideBall();
          return;
        }

        const seg = choreography.ballSegments.find(
          (s) => elapsed >= s.startMs && elapsed <= s.endMs,
        );

        if (!seg) {
          if (ballGroupRef.current) ballGroupRef.current.style.opacity = '0';
          rafId = requestAnimationFrame(animateFrame);
          return;
        }

        const span = Math.max(1, seg.endMs - seg.startMs);
        const rawT = Math.min(1, Math.max(0, (elapsed - seg.startMs) / span));
        const easeT =
          seg.kind === 'hit' ? 1 - (1 - rawT) * (1 - rawT) * 0.35 : rawT;
        const gx = seg.from.x + (seg.to.x - seg.from.x) * easeT;
        const gy = seg.from.y + (seg.to.y - seg.from.y) * easeT;
        const lift = 4 * seg.arcLift * rawT * (1 - rawT);
        const ballScale = 0.88 + Math.min(0.85, lift / 135);
        const shadowScale = Math.max(0.42, 1 - lift / 220);

        if (ballGroupRef.current) {
          ballGroupRef.current.style.opacity = '1';
        }
        if (ballShadowRef.current) {
          ballShadowRef.current.setAttribute(
            'transform',
            `translate(${gx.toFixed(1)}, ${gy.toFixed(1)}) scale(${shadowScale.toFixed(2)})`,
          );
          ballShadowRef.current.setAttribute(
            'opacity',
            Math.max(0.16, 0.48 - lift / 260).toFixed(2),
          );
        }
        if (ballBodyRef.current) {
          ballBodyRef.current.setAttribute(
            'transform',
            `translate(${gx.toFixed(1)}, ${(gy - lift).toFixed(1)}) scale(${ballScale.toFixed(2)})`,
          );
        }
        if (ballTrailRef.current) {
          if (seg.isTrail) {
            const trailT = Math.max(0, rawT - 0.16);
            const trailLift = 4 * seg.arcLift * trailT * (1 - trailT);
            const tx = seg.from.x + (seg.to.x - seg.from.x) * trailT;
            const ty = seg.from.y + (seg.to.y - seg.from.y) * trailT - trailLift;
            ballTrailRef.current.setAttribute(
              'd',
              `M ${tx.toFixed(1)} ${ty.toFixed(1)} L ${gx.toFixed(1)} ${(gy - lift).toFixed(1)}`,
            );
            ballTrailRef.current.style.opacity = '0.58';
          } else {
            ballTrailRef.current.style.opacity = '0';
          }
        }

        rafId = requestAnimationFrame(animateFrame);
      };
      rafId = requestAnimationFrame(animateFrame);
    }

    return () => {
      window.clearTimeout(swingTimer);
      if (impactTimer !== null) window.clearTimeout(impactTimer);
      window.clearTimeout(returnTimer);
      if (rafId) cancelAnimationFrame(rafId);
      hideBall();
    };
  }, [choreography, playPulseKey, cartoonMode]);

  const awayTeam = getTeamById(game.away.teamId);
  const homeTeam = getTeamById(game.home.teamId);
  const battingTeam = game.half === 'top' ? awayTeam : homeTeam;
  const fieldingTeam = game.half === 'top' ? homeTeam : awayTeam;
  const fieldingSlice = game.half === 'top' ? game.home : game.away;
  const currentPitcher =
    fieldingTeam.pitchers.find((p) => p.id === fieldingSlice.pitcherId) ?? fieldingTeam.pitchers[0];
  const currentBatter = getCurrentBatter(game);

  const lastPlayTeam = lastPlay ? getTeamById(lastPlay.battingTeamId) : battingTeam;
  const lastPlayBatter = lastPlay
    ? lastPlayTeam.lineup.find((b) => b.id === lastPlay.batterId)
    : undefined;

  const showSwingBatter = Boolean(swingActive && lastPlay);
  const activePlateTeam = showSwingBatter ? lastPlayTeam : battingTeam;
  const activePlateBatterNumber = showSwingBatter
    ? lastPlay!.batterNumber
    : currentBatter.number;
  const activePlateBatterName = showSwingBatter ? lastPlay!.batterName : currentBatter.name;
  const activePlateBats = showSwingBatter
    ? (lastPlayBatter?.bats ?? 'R')
    : currentBatter.bats;
  const shouldBatterSwing = Boolean(showSwingBatter && lastPlay && lastPlay.effectiveCode !== 'BB');

  const effectiveCode = lastPlay?.effectiveCode;
  const isHr = effectiveCode === 'HR';
  const isHit =
    effectiveCode === '1B' || effectiveCode === '2B' || effectiveCode === '3B';
  const isWalk = effectiveCode === 'BB' || effectiveCode === 'HBP';
  const isEvent = effectiveCode === 'ERR' || effectiveCode === 'WP';
  const isStrikeout = effectiveCode === 'SO';
  const isOut = Boolean(lastPlay && !isHr && !isHit && !isWalk && !isEvent);
  const isCrowdExcited = Boolean(
    lastPlay && (isHr || game.isWalkOff || isHit || lastPlay.runsScored > 0),
  );
  const keySituation = getKeySituation(game);

  const displayInnings = Math.max(
    game.totalInnings,
    game.away.inningScores.length,
    game.home.inningScores.length,
  );

  const bannerLabel = lastPlay
    ? lastPlay.isJoker && lastPlay.cardTitle
      ? `${lastPlay.cardEmoji ?? '🃏'} ${lastPlay.cardTitle}`
      : effectiveCode === 'HR' && lastPlay.runsScored === 4
        ? '¡GRAND SLAM!'
        : getEffectiveOutcomeLabel(effectiveCode!)
    : '';

  const moveByRole = useMemo(() => {
    const map = new Map<FielderRole, { target: Point; isPrimary: boolean }>();
    if (fielderPhase === 'chase' && choreography) {
      for (const mv of choreography.fielderMoves) {
        map.set(mv.role, { target: mv.target, isPrimary: mv.isPrimary });
      }
    }
    return map;
  }, [fielderPhase, choreography]);

  const renderCrowdPerson = (p: CrowdPerson, idx: number, side: string) => {
    const shirtColor =
      p.palette === 'home'
        ? homeTeam.primaryColor
        : p.palette === 'away'
          ? awayTeam.primaryColor
          : '#475569';
    const capColor =
      p.palette === 'home'
        ? homeTeam.accentColor
        : p.palette === 'away'
          ? awayTeam.accentColor
          : '#cbd5e1';

    return (
      <g
        key={`${side}-${idx}`}
        className={isCrowdExcited ? 'animate-crowd-cheer' : 'animate-crowd-idle'}
        style={{
          animationDelay: `${((idx % 6) * 0.08).toFixed(2)}s`,
        }}
      >
        <path
          d={`M ${p.x - 5.5} ${p.y + 7.5} Q ${p.x} ${p.y} ${p.x + 5.5} ${p.y + 7.5} Z`}
          fill={shirtColor}
        />
        <circle cx={p.x} cy={p.y - 2} r="3.1" fill={p.skinColor} />
        <path
          d={`M ${p.x - 3.3} ${p.y - 2.6} Q ${p.x} ${p.y - 6.4} ${p.x + 3.3} ${p.y - 2.6} Z`}
          fill={capColor}
        />
        {(isCrowdExcited || p.hasPennant) && (
          <>
            <line
              x1={p.x + 4}
              y1={p.y + 2.5}
              x2={p.x + 7}
              y2={p.y - 7.5}
              stroke={p.skinColor}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {p.hasPennant && (
              <polygon
                points={`${p.x + 7},${p.y - 7.5} ${p.x + 16},${p.y - 10} ${p.x + 7},${p.y - 12.5}`}
                fill={p.palette === 'away' ? awayTeam.accentColor : homeTeam.accentColor}
              />
            )}
          </>
        )}
      </g>
    );
  };

  const svgViewBox =
    cartoonMode && viewport.isPortrait
      ? '120 96 960 612'
      : `0 0 ${STADIUM_VIEWBOX.width} ${STADIUM_VIEWBOX.height}`;

  const cartoonNeonBanner = (
    <div
      key={`banner-${playPulseKey}`}
      className={`animate-tcg-banner-pop rounded-full border px-3 py-0.5 text-center shadow-lg lg:px-3.5 ${
        !lastPlay
          ? 'border-emerald-300/70 bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.65)]'
          : lastPlay.isJoker
            ? 'border-fuchsia-200 bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_0_18px_rgba(217,70,239,0.7)]'
            : isHr || game.isWalkOff
              ? 'border-amber-200 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.75)]'
              : isHit || isWalk || isEvent
                ? 'border-emerald-200 bg-gradient-to-r from-emerald-600 to-emerald-400 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.65)]'
                : 'border-rose-300/75 bg-gradient-to-r from-rose-700 to-red-600 text-white shadow-[0_0_16px_rgba(239,68,68,0.65)]'
      }`}
    >
      <span className="font-display text-xs tracking-wider uppercase sm:text-sm lg:text-base">
        {lastPlay ? (
          <>
            {bannerLabel}
            {lastPlay.runsScored > 0 ? ` • +${lastPlay.runsScored} C` : ''}
            {game.isWalkOff ? ' • ¡WALK-OFF!' : ''}
          </>
        ) : (
          '⚾ ¡PLAY BALL!'
        )}
      </span>
    </div>
  );

  return (
    <div
      onPointerDown={onBoardPointerDown}
      className={`relative flex w-full flex-col bg-[var(--bg-base)] lg:items-center lg:justify-center lg:overflow-hidden ${
        cartoonMode ? 'h-full overflow-hidden' : 'lg:h-[calc(100dvh-56px)]'
      }`}
    >
      {/* Estadio 2D Proporcionado 1200x720 */}
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden ${
          cartoonMode
            ? 'order-2 min-h-0 flex-1 bg-[#061121] lg:order-none lg:h-full lg:bg-transparent'
            : 'order-2 aspect-[1200/720] max-h-[44dvh] sm:max-h-[52dvh] lg:order-none lg:aspect-auto lg:h-full lg:max-h-none'
        }`}
      >
        <svg
          viewBox={svgViewBox}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full select-none"
        >
        <defs>
          <linearGradient id="skyNightGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#030812" />
            <stop offset="58%" stopColor="#091a30" />
            <stop offset="100%" stopColor="#122d4c" />
          </linearGradient>
          <radialGradient id="fieldGrassGrad" cx="50%" cy="82%" r="76%">
            <stop offset="0%" stopColor="#289458" />
            <stop offset="52%" stopColor="#176139" />
            <stop offset="100%" stopColor="#0c3620" />
          </radialGradient>
          <pattern
            id="outfieldMow"
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="22" height="44" fill="rgba(255,255,255,0.038)" />
            <rect x="22" width="22" height="44" fill="rgba(0,0,0,0.05)" />
          </pattern>
          <pattern id="infieldMow" width="24" height="24" patternUnits="userSpaceOnUse">
            <rect width="24" height="12" fill="rgba(255,255,255,0.04)" />
            <rect y="12" width="24" height="12" fill="rgba(0,0,0,0.045)" />
          </pattern>
          <radialGradient id="infieldDirtGrad" cx="50%" cy="55%" r="60%">
            <stop offset="0%" stopColor="#cd8b51" />
            <stop offset="72%" stopColor="#ab6a37" />
            <stop offset="100%" stopColor="#854b20" />
          </radialGradient>
          <linearGradient id="wallDarkGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0e2c48" />
            <stop offset="100%" stopColor="#071829" />
          </linearGradient>
          <linearGradient id="grandstandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#112540" />
            <stop offset="100%" stopColor="#081424" />
          </linearGradient>
          <clipPath id="fieldClip">
            <path d="M 159 359 Q 600 65 1041 359 L 1180 465 L 1180 720 L 20 720 L 20 465 Z" />
          </clipPath>
        </defs>

        {/* 1. Cielo nocturno + Estrellas */}
        <rect width="1200" height="720" fill="url(#skyNightGrad)" />
        {STARS.map(([sx, sy, sr], idx) => (
          <circle key={idx} cx={sx} cy={sy} r={sr} fill="#e2e8f0" opacity="0.52" />
        ))}

        {/* 2. Bowl curvo de gradas envolvente */}
        <path
          d="M 105 335 Q 600 22 1095 335 L 1055 370 Q 600 84 145 370 Z"
          fill="url(#grandstandGrad)"
          stroke="#223d63"
          strokeWidth="1.5"
        />
        {/* Escalones / barandal intermedio de gradas */}
        <path
          d="M 126 352 Q 600 54 1074 352"
          fill="none"
          stroke="#2c4b75"
          strokeWidth="1.6"
        />
        <path
          d="M 142 365 Q 600 76 1058 365"
          fill="none"
          stroke="#334155"
          strokeWidth="1.4"
        />

        {/* Gradas laterales de foul (3ª y 1ª base) */}
        <polygon
          points="15,435 145,358 370,565 160,715 15,715"
          fill="#0b1a2e"
          stroke="#1f385c"
          strokeWidth="1.4"
        />
        <polygon
          points="1185,435 1055,358 830,565 1040,715 1185,715"
          fill="#0b1a2e"
          stroke="#1f385c"
          strokeWidth="1.4"
        />

        {/* Público animado en gradas curvas */}
        <g>{LEFT_CROWD.map((p, i) => renderCrowdPerson(p, i, 'L'))}</g>
        <g>{RIGHT_CROWD.map((p, i) => renderCrowdPerson(p, i, 'R'))}</g>

        {/* Flashes de cámara en gradas */}
        {CAMERA_FLASHES.map(([fx, fy, fdelay], i) => (
          <circle
            key={i}
            cx={fx}
            cy={fy}
            r="3.6"
            fill="#ffffff"
            className="animate-camera-flash"
            style={{ animationDelay: fdelay }}
          />
        ))}

        {/* Batter's Eye (Ojo de bateador en jardín central) */}
        <path
          d="M 488 228 Q 600 185 712 228 L 712 135 Q 600 112 488 135 Z"
          fill="#092419"
          stroke="#1f4c38"
          strokeWidth="1.5"
        />

        {/* 4 Torres metálicas de iluminación + haces volumétricos */}
        {[
          { x: 108, y: 74, baseY: 325, cone: '108,74 -20,420 270,400', color: '#fef08a' },
          { x: 326, y: 58, baseY: 235, cone: '326,58 180,380 480,370', color: '#fde68a' },
          { x: 874, y: 58, baseY: 235, cone: '874,58 720,370 1020,380', color: '#bae6fd' },
          { x: 1092, y: 74, baseY: 325, cone: '1092,74 930,400 1220,420', color: '#fef08a' },
        ].map((tower, idx) => (
          <g key={idx}>
            <line
              x1={tower.x - 4}
              y1={tower.y}
              x2={tower.x - 8}
              y2={tower.baseY}
              stroke="#334155"
              strokeWidth="2.5"
            />
            <line
              x1={tower.x + 4}
              y1={tower.y}
              x2={tower.x + 8}
              y2={tower.baseY}
              stroke="#334155"
              strokeWidth="2.5"
            />
            <rect
              x={tower.x - 20}
              y={tower.y - 8}
              width="40"
              height="12"
              rx="3"
              fill="#475569"
              stroke="#cbd5e1"
              strokeWidth="0.9"
            />
            <polygon
              points={tower.cone}
              fill={tower.color}
              opacity={isHr || game.isWalkOff ? '0.095' : '0.042'}
            />
            {[-12, -4, 4, 12].map((dx) => (
              <circle key={dx} cx={tower.x + dx} cy={tower.y - 2} r="2.6" fill="#fef9c3" />
            ))}
          </g>
        ))}

        {/* Fuegos artificiales finitos en SVG al conectar HR o Walk-Off */}
        {lastPlay && (isHr || game.isWalkOff) && playPulseKey > 0 && (
          <g key={`fw-svg-${playPulseKey}`}>
            {[
              { cx: 225, cy: 120, color: lastPlayTeam.accentColor },
              { cx: 975, cy: 120, color: lastPlayTeam.primaryColor },
              { cx: 600, cy: 92, color: '#fbbf24' },
            ].map((burst, bIdx) => (
              <g
                key={bIdx}
                transform={`translate(${burst.cx}, ${burst.cy})`}
                className="animate-firework"
              >
                {FIREWORK_RAYS.map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const x1 = Math.cos(rad) * 8;
                  const y1 = Math.sin(rad) * 8;
                  const x2 = Math.cos(rad) * 30;
                  const y2 = Math.sin(rad) * 30;
                  return (
                    <g key={deg}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={burst.color}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      />
                      <circle cx={x2 * 1.14} cy={y2 * 1.14} r="2.6" fill="#fef08a" />
                    </g>
                  );
                })}
              </g>
            ))}
          </g>
        )}

        {/* 3. Césped completo con franjas de corte y pista de advertencia */}
        <g clipPath="url(#fieldClip)">
          <rect width="1200" height="720" fill="url(#fieldGrassGrad)" />
          <rect width="1200" height="720" fill="url(#outfieldMow)" />
          {/* Pista de advertencia arcillosa curva */}
          <path
            d="M 159 368 Q 600 75 1041 368"
            fill="none"
            stroke="#9a5b2c"
            strokeWidth="22"
            opacity="0.62"
          />
          {/* Aro estético en jardín profundo */}
          <circle
            cx="600"
            cy="550"
            r="260"
            fill="none"
            stroke="rgba(255,255,255,0.035)"
            strokeWidth="24"
          />
        </g>

        {/* Barda acolchada + cinta LED festiva + borde amarillo HR */}
        <path
          d="M 159 343 Q 600 49 1041 343 L 1041 362 Q 600 68 159 362 Z"
          fill="url(#wallDarkGrad)"
        />
        <path
          d="M 159 343 Q 600 49 1041 343"
          fill="none"
          stroke="#eab308"
          strokeWidth="4.5"
        />
        <path
          key={`ribbon-${playPulseKey}`}
          d="M 164 352 Q 600 59 1036 352"
          fill="none"
          stroke={isCrowdExcited ? battingTeam.accentColor : '#38bdf8'}
          strokeWidth="2.2"
          opacity={isCrowdExcited ? '0.92' : '0.35'}
          className={isCrowdExcited ? 'animate-ribbon-pulse' : ''}
        />

        {/* Banderines ondeando sobre la barda */}
        {[
          { x: 245, y: 286, color: awayTeam.primaryColor },
          { x: 600, y: 192, color: '#fbbf24' },
          { x: 955, y: 286, color: homeTeam.primaryColor },
        ].map((flag, idx) => (
          <g key={idx} transform={`translate(${flag.x}, ${flag.y})`}>
            <line x1="0" y1="0" x2="0" y2="-24" stroke="#cbd5e1" strokeWidth="1.8" />
            <polygon
              points="0,-24 18,-19 0,-13"
              fill={flag.color}
              className="animate-flag-wave"
            />
          </g>
        ))}

        {/* Marcas de distancia reales sobre la barda */}
        <text x="182" y="346" fill="#fef08a" fontSize="12" fontWeight="800">
          325
        </text>
        <text x="372" y="254" textAnchor="middle" fill="#fef08a" fontSize="11.5" fontWeight="800">
          375
        </text>
        <text x="600" y="206" textAnchor="middle" fill="#fef08a" fontSize="12.5" fontWeight="800">
          400
        </text>
        <text x="828" y="254" textAnchor="middle" fill="#fef08a" fontSize="11.5" fontWeight="800">
          375
        </text>
        <text x="1018" y="346" textAnchor="end" fill="#fef08a" fontSize="12" fontWeight="800">
          325
        </text>

        {/* Postes de foul en esquinas exactas */}
        {[STADIUM_GEOM.LF_POLE, STADIUM_GEOM.RF_POLE].map((pole, idx) => (
          <g key={idx} transform={`translate(${pole.x}, ${pole.y})`}>
            <line x1="0" y1="0" x2="0" y2="-76" stroke="#facc15" strokeWidth="4" />
            <rect
              x={idx === 0 ? -12 : 0}
              y="-74"
              width="12"
              height="48"
              fill="rgba(250, 204, 21, 0.22)"
              stroke="#facc15"
              strokeWidth="1"
            />
          </g>
        ))}

        {/* Dugouts Visita (3B) y Local (1B) paralelos a las líneas de foul, despejados de los paneles HUD */}
        <g transform="translate(414, 590) rotate(33)">
          <rect
            x="-42"
            y="-13"
            width="84"
            height="22"
            rx="4"
            fill="#0d192b"
            stroke={awayTeam.accentColor}
            strokeWidth="1.6"
          />
          <rect x="-38" y="-10" width="76" height="5" fill={awayTeam.primaryColor} />
          <text
            x="0"
            y="4.5"
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize="9.5"
            fontWeight="800"
          >
            {awayTeam.shortName}
          </text>
        </g>
        <g transform="translate(786, 590) rotate(-33)">
          <rect
            x="-42"
            y="-13"
            width="84"
            height="22"
            rx="4"
            fill="#0d192b"
            stroke={homeTeam.accentColor}
            strokeWidth="1.6"
          />
          <rect x="-38" y="-10" width="76" height="5" fill={homeTeam.primaryColor} />
          <text
            x="0"
            y="4.5"
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize="9.5"
            fontWeight="800"
          >
            {homeTeam.shortName}
          </text>
        </g>

        {/* Líneas de foul colineales: Home -> 3B/1B -> Postes 325 */}
        <line
          x1={STADIUM_GEOM.HOME.x}
          y1={STADIUM_GEOM.HOME.y}
          x2={STADIUM_GEOM.LF_POLE.x}
          y2={STADIUM_GEOM.LF_POLE.y}
          stroke="#f8fafc"
          strokeWidth="2.8"
          opacity="0.82"
        />
        <line
          x1={STADIUM_GEOM.HOME.x}
          y1={STADIUM_GEOM.HOME.y}
          x2={STADIUM_GEOM.RF_POLE.x}
          y2={STADIUM_GEOM.RF_POLE.y}
          stroke="#f8fafc"
          strokeWidth="2.8"
          opacity="0.82"
        />

        {/* 4. Tierra del Infield proporcionada (pico en y≈428, dejando amplio jardín) */}
        <path
          d="M 426 554 Q 600 412 774 554 L 628 656 Q 600 676 572 656 Z"
          fill="url(#infieldDirtGrad)"
          stroke="#6b3b18"
          strokeWidth="1.8"
        />

        {/* Pasto interno del diamante con franjas */}
        <polygon
          points="600,494 708,564 600,634 492,564"
          fill="#1b7444"
          stroke="#e2e8f0"
          strokeWidth="2"
        />
        <polygon points="600,494 708,564 600,634 492,564" fill="url(#infieldMow)" />

        {/* Círculos On-Deck */}
        <circle
          cx="512"
          cy="660"
          r="14"
          fill="#7c471e"
          stroke="#e2e8f0"
          strokeWidth="1.4"
          opacity="0.85"
        />
        <circle
          cx="688"
          cy="660"
          r="14"
          fill="#7c471e"
          stroke="#e2e8f0"
          strokeWidth="1.4"
          opacity="0.85"
        />

        {/* Lomita del pitcher */}
        <circle
          cx={STADIUM_GEOM.MOUND.x}
          cy={STADIUM_GEOM.MOUND.y}
          r="28"
          fill="#9a5c2f"
          stroke="#7c471e"
          strokeWidth="1.6"
        />
        <circle cx={STADIUM_GEOM.MOUND.x} cy={STADIUM_GEOM.MOUND.y - 1} r="19" fill="#b77541" opacity="0.72" />
        <rect
          x={STADIUM_GEOM.MOUND.x - 13}
          y={STADIUM_GEOM.MOUND.y - 3}
          width="26"
          height="5.5"
          rx="1.8"
          fill="#f8fafc"
        />

        {/* Home Plate + Cajas de bateo y catcher */}
        <circle
          cx={STADIUM_GEOM.HOME.x}
          cy={STADIUM_GEOM.HOME.y}
          r="34"
          fill="#9a5c2f"
          stroke="#7c471e"
          strokeWidth="1.4"
        />
        <rect
          x={STADIUM_GEOM.HOME.x - 28}
          y={STADIUM_GEOM.HOME.y - 14}
          width="17"
          height="28"
          fill="none"
          stroke="rgba(248,250,252,0.75)"
          strokeWidth="1.4"
        />
        <rect
          x={STADIUM_GEOM.HOME.x + 11}
          y={STADIUM_GEOM.HOME.y - 14}
          width="17"
          height="28"
          fill="none"
          stroke="rgba(248,250,252,0.75)"
          strokeWidth="1.4"
        />
        <rect
          x={STADIUM_GEOM.HOME.x - 11}
          y={STADIUM_GEOM.HOME.y + 18}
          width="22"
          height="20"
          fill="none"
          stroke="rgba(248,250,252,0.58)"
          strokeWidth="1.2"
        />
        <polygon
          points={`${STADIUM_GEOM.HOME.x},${STADIUM_GEOM.HOME.y + 11} ${STADIUM_GEOM.HOME.x - 10},${STADIUM_GEOM.HOME.y + 2} ${STADIUM_GEOM.HOME.x - 10},${STADIUM_GEOM.HOME.y - 8} ${STADIUM_GEOM.HOME.x + 10},${STADIUM_GEOM.HOME.y - 8} ${STADIUM_GEOM.HOME.x + 10},${STADIUM_GEOM.HOME.y + 2}`}
          fill="#f8fafc"
          stroke="#94a3b8"
          strokeWidth="1.3"
        />

        {/* Almohadillas 2B, 1B, 3B */}
        {[
          { pos: STADIUM_GEOM.SECOND, occupied: Boolean(game.bases.second) },
          { pos: STADIUM_GEOM.FIRST, occupied: Boolean(game.bases.first) },
          { pos: STADIUM_GEOM.THIRD, occupied: Boolean(game.bases.third) },
        ].map((pad, idx) => (
          <g key={idx} transform={`translate(${pad.pos.x}, ${pad.pos.y}) rotate(45)`}>
            <rect x="-8" y="-8" width="20" height="20" rx="2.5" fill="rgba(0,0,0,0.32)" />
            <rect
              x="-10"
              y="-10"
              width="20"
              height="20"
              rx="2.5"
              fill={pad.occupied ? '#fef08a' : '#ffffff'}
              stroke="#0f172a"
              strokeWidth="1.6"
            />
          </g>
        ))}

        {!game.bases.first && (
          <text
            x={STADIUM_GEOM.FIRST.x + 26}
            y={STADIUM_GEOM.FIRST.y + 5}
            fill="#fef3c7"
            fontSize="12"
            fontWeight="800"
          >
            1B
          </text>
        )}
        {!game.bases.second && (
          <text
            x={STADIUM_GEOM.SECOND.x}
            y={STADIUM_GEOM.SECOND.y - 18}
            textAnchor="middle"
            fill="#fef3c7"
            fontSize="12"
            fontWeight="800"
          >
            2B
          </text>
        )}
        {!game.bases.third && (
          <text
            x={STADIUM_GEOM.THIRD.x - 28}
            y={STADIUM_GEOM.THIRD.y + 5}
            textAnchor="end"
            fill="#fef3c7"
            fontSize="12"
            fontWeight="800"
          >
            3B
          </text>
        )}

        {/* Anillo visual en el punto de captura/fildeo */}
        {impactVisible && choreography?.impactPoint && (
          <circle
            key={`catch-${playPulseKey}`}
            cx={choreography.impactPoint.x}
            cy={choreography.impactPoint.y}
            r="14"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.5"
            className="animate-catch-ring"
          />
        )}

        {/* 5. Los 7 Jugadores de Campo Dinámicos (corren por la pelota y regresan) */}
        {FIELDER_ROLES.map((role, idx) => {
          const homePos = FIELDER_HOME_POSITIONS[role];
          const move = moveByRole.get(role);
          const targetPos = move ? move.target : homePos;
          const isMoving = Boolean(move);
          const facingLeft = targetPos.x < homePos.x;

          return (
            <FielderSprite
              key={role}
              x={targetPos.x}
              y={targetPos.y}
              team={fieldingTeam}
              isMoving={isMoving}
              facingLeft={facingLeft}
              isPrimary={move?.isPrimary ?? false}
              roleLabel={ROLE_TITLES[role]}
              delay={`${(idx * 0.25).toFixed(2)}s`}
            />
          );
        })}

        {/* Pitcher y Catcher */}
        <PitcherSprite
          team={fieldingTeam}
          throws={currentPitcher.throws}
          animateKey={playPulseKey}
        />
        <CatcherSprite team={fieldingTeam} />

        {/* Corredores siguiendo senderos reales de base */}
        {game.bases.first && (
          <RunnerSprite
            key={`r1-${game.bases.first.playerId}-${playPulseKey}`}
            x={STADIUM_GEOM.FIRST.x}
            y={STADIUM_GEOM.FIRST.y}
            waypoints={buildRunnerWaypoints(
              game.bases.first.playerId,
              lastPlay?.previousBases,
              'first',
            )}
            team={battingTeam}
            playerNumber={game.bases.first.playerNumber}
            playerName={game.bases.first.playerName}
            baseLabel="1B"
          />
        )}
        {game.bases.second && (
          <RunnerSprite
            key={`r2-${game.bases.second.playerId}-${playPulseKey}`}
            x={STADIUM_GEOM.SECOND.x}
            y={STADIUM_GEOM.SECOND.y}
            waypoints={buildRunnerWaypoints(
              game.bases.second.playerId,
              lastPlay?.previousBases,
              'second',
            )}
            team={battingTeam}
            playerNumber={game.bases.second.playerNumber}
            playerName={game.bases.second.playerName}
            baseLabel="2B"
          />
        )}
        {game.bases.third && (
          <RunnerSprite
            key={`r3-${game.bases.third.playerId}-${playPulseKey}`}
            x={STADIUM_GEOM.THIRD.x}
            y={STADIUM_GEOM.THIRD.y}
            waypoints={buildRunnerWaypoints(
              game.bases.third.playerId,
              lastPlay?.previousBases,
              'third',
            )}
            team={battingTeam}
            playerNumber={game.bases.third.playerNumber}
            playerName={game.bases.third.playerName}
            baseLabel="3B"
          />
        )}

        {/* Bateador sincronizado */}
        {!game.isFinished && (
          <BatterSprite
            key={`bat-${activePlateBatterNumber}-${showSwingBatter ? 'swing' : 'ready'}`}
            team={activePlateTeam}
            playerNumber={activePlateBatterNumber}
            playerName={activePlateBatterName}
            bats={activePlateBats}
            pitcherThrows={currentPitcher.throws}
            shouldSwing={shouldBatterSwing}
            animateKey={showSwingBatter ? playPulseKey : 0}
          />
        )}

        {/* Destello de contacto en Home Plate */}
        {lastPlay && choreography?.showContactFlash && playPulseKey > 0 && (
          <polygon
            key={`flash-${playPulseKey}`}
            points="600,626 605,638 618,638 608,646 612,658 600,650 588,658 592,646 582,638 595,638"
            fill="#fde047"
            className="animate-contact-flash"
          />
        )}

        {/* Estela + Pelota 3D + Sombra en suelo (animación RAF sin re-renders) */}
        <path
          ref={ballTrailRef}
          d=""
          fill="none"
          stroke="rgba(255, 255, 255, 0.72)"
          strokeWidth="3.5"
          strokeLinecap="round"
          style={{ opacity: 0 }}
        />
        <g ref={ballGroupRef} style={{ opacity: 0 }}>
          <ellipse ref={ballShadowRef} cx="0" cy="0" rx="6.5" ry="2.8" fill="rgba(0,0,0,0.45)" />
          <g ref={ballBodyRef}>
            <circle cx="0" cy="0" r="6" fill="rgba(255,255,255,0.28)" />
            <circle
              cx="0"
              cy="0"
              r="4.6"
              fill="#ffffff"
              stroke="#e11d48"
              strokeWidth="1.5"
            />
          </g>
        </g>

        {/* Sello K en Ponche */}
        {lastPlay && isStrikeout && playPulseKey > 0 && (
          <text
            key={`k-svg-${playPulseKey}`}
            x={STADIUM_GEOM.HOME.x}
            y={STADIUM_GEOM.HOME.y - 34}
            textAnchor="middle"
            fill="#fb7185"
            fontSize="36"
            fontWeight="900"
            className="font-display animate-contact-flash"
          >
            K
          </text>
        )}

        {/* Pop breve de carrera anotada sobre Home Plate */}
        {lastPlay && lastPlay.runsScored > 0 && playPulseKey > 0 && (
          <text
            key={`run-pop-${playPulseKey}`}
            x={STADIUM_GEOM.HOME.x}
            y={STADIUM_GEOM.HOME.y - 44}
            textAnchor="middle"
            fill="#fbbf24"
            fontSize="24"
            fontWeight="900"
            className="font-display animate-runner-pop"
          >
            +{lastPlay.runsScored} C
          </text>
        )}
      </svg>

        {/* Letrero neón compacto dentro del cielo superior del estadio en móvil/portrait (< lg) */}
        {cartoonMode && (
          <div className="pointer-events-none absolute top-1.5 left-1/2 z-20 -translate-x-1/2 lg:hidden">
            {cartoonNeonBanner}
          </div>
        )}

        {/* Pregón visual del vendedor de estadio sobre las gradas */}
        {vendorShout && (
          <div
            key={`vendor-${vendorShout.id}`}
            className={`animate-runner-pop pointer-events-none absolute top-9 z-20 rounded-xl border border-amber-300/70 bg-amber-400/95 px-2.5 py-1 text-xs font-extrabold text-slate-950 shadow-xl lg:top-[148px] ${
              vendorShout.side === 'left' ? 'left-[8%] lg:left-[18%]' : 'right-[6%] lg:right-[8%]'
            }`}
          >
            {vendorShout.text}
          </div>
        )}
      </div>

      {/* Pizarra: Broadcast Bug separado arriba en móvil/portrait, flotante sobre gradas en escritorio */}
      {cartoonMode ? (
        <div className="order-1 z-20 flex w-full shrink-0 flex-col items-center bg-[#060d1b] px-2 pt-1.5 pb-1 lg:pointer-events-none lg:order-none lg:absolute lg:inset-x-0 lg:top-2 lg:gap-1.5 lg:bg-transparent lg:px-4 lg:pt-0 lg:pb-0">
          <button
            type="button"
            onClick={onOpenBoxScore}
            title="Toca para ver el Box Score completo"
            className="pointer-events-auto w-full max-w-[460px] cursor-pointer rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#101a30]/95 to-[#091020]/95 px-2.5 py-1.5 text-left shadow-[0_8px_22px_rgba(0,0,0,0.55)] backdrop-blur-md transition hover:border-amber-300/75 active:scale-[0.99]"
          >
            <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-extrabold">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="font-display truncate text-xs tracking-wider text-amber-300 uppercase sm:text-sm">
                  {homeTeam.stadium}
                </span>
                {keySituation && (
                  <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
                    {keySituation}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {game.isFinished ? (
                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300 uppercase">
                    Final {game.isWalkOff ? '• Walk-Off' : ''}
                  </span>
                ) : (
                  <>
                    <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300 uppercase">
                      {game.half === 'top' ? '▲ Alta' : '▼ Baja'} {game.inning}ª
                    </span>
                    <div className="flex items-center gap-1" title={`${game.outs} Outs`}>
                      <span className="text-[9px] font-bold text-slate-400">OUT</span>
                      {[0, 1, 2].map((idx) => (
                        <span
                          key={idx}
                          className={`h-2 w-2 rounded-full border ${
                            idx < game.outs
                              ? 'border-rose-200 bg-rose-500 shadow-[0_0_7px_rgba(244,63,94,0.95)]'
                              : 'border-slate-500/70 bg-slate-800/80'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div
                className={`flex items-center justify-between rounded-lg border px-2 py-1 ${
                  !game.isFinished && game.half === 'top'
                    ? 'border-amber-400/60 bg-amber-400/10'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <TeamBadge team={awayTeam} size="xs" />
                  <span className="font-display text-sm leading-none text-white">
                    {awayTeam.shortName}
                  </span>
                  {game.mode === 'ai' && game.userSide === 'away' && (
                    <span className="rounded bg-amber-400/20 px-1 text-[8px] font-black text-amber-300">
                      TÚ
                    </span>
                  )}
                </div>
                <div className="font-mono-stats flex items-baseline gap-1.5">
                  <span className="text-base leading-none font-black text-white">
                    {game.away.runs}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {game.away.hits}H {game.away.errors}E
                  </span>
                </div>
              </div>

              <div
                className={`flex items-center justify-between rounded-lg border px-2 py-1 ${
                  !game.isFinished && game.half === 'bottom'
                    ? 'border-amber-400/60 bg-amber-400/10'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <TeamBadge team={homeTeam} size="xs" />
                  <span className="font-display text-sm leading-none text-white">
                    {homeTeam.shortName}
                  </span>
                  {game.mode === 'ai' && game.userSide === 'home' && (
                    <span className="rounded bg-amber-400/20 px-1 text-[8px] font-black text-amber-300">
                      TÚ
                    </span>
                  )}
                </div>
                <div className="font-mono-stats flex items-baseline gap-1.5">
                  <span className="text-base leading-none font-black text-white">
                    {game.home.runs}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {game.home.hits}H {game.home.errors}E
                  </span>
                </div>
              </div>
            </div>
          </button>

          {/* Letrero neón central dinámico en escritorio */}
          <div className="hidden lg:block">{cartoonNeonBanner}</div>
        </div>
      ) : (
        <div className="order-1 z-20 flex w-full flex-col items-center gap-1 px-2 pt-2 lg:pointer-events-none lg:order-none lg:absolute lg:top-2 lg:left-1/2 lg:w-auto lg:max-w-[96vw] lg:-translate-x-1/2 lg:gap-1.5 lg:p-0">
        <div className="pointer-events-auto w-full max-w-full overflow-x-auto rounded-2xl border-2 border-amber-400/50 bg-[var(--bg-surface)]/95 px-2.5 py-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.75)] backdrop-blur-md sm:px-3 sm:py-2 lg:w-auto">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 pb-1 sm:mb-1.5 sm:gap-3">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm tracking-widest text-amber-300 sm:text-base">
                {homeTeam.stadium}
              </span>
              {keySituation && (
                <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
                  {keySituation}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {game.isFinished ? (
                <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
                  Final {game.isWalkOff ? '• Walk-Off' : ''}
                </span>
              ) : (
                <>
                  <span className="text-[11px] font-extrabold tracking-wider text-emerald-300 uppercase">
                    {game.half === 'top' ? '▲ Alta' : '▼ Baja'} {game.inning}ª
                  </span>
                  <div className="flex items-center gap-1" title={`${game.outs} Outs`}>
                    {[0, 1, 2].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2.5 w-2.5 rounded-full border ${
                          idx < game.outs
                            ? 'border-rose-200 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.95)]'
                            : 'border-slate-600 bg-slate-800'
                        }`}
                      />
                    ))}
                    <span className="ml-0.5 text-[11px] font-bold text-slate-300">OUT</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <table className="font-mono-stats w-full text-center text-xs lg:w-auto">
            <thead>
              <tr className="text-[11px] text-slate-300">
                <th className="pr-2.5 text-left font-sans font-bold tracking-wider sm:pr-3">EQUIPO</th>
                {Array.from({ length: displayInnings }, (_, i) => i + 1).map((inn) => (
                  <th
                    key={inn}
                    className={`w-5 py-0.5 sm:w-6 ${
                      !game.isFinished && game.inning === inn ? 'font-bold text-amber-300' : ''
                    }`}
                  >
                    {inn}
                  </th>
                ))}
                <th className="border-l border-slate-700 pl-2 text-amber-300 sm:pl-2.5">C</th>
                <th className="pl-1.5 text-emerald-300 sm:pl-2">H</th>
                <th className="pl-1.5 text-slate-300 sm:pl-2">E</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-800/80">
                <td className="py-1 pr-2.5 text-left font-sans sm:pr-3">
                  <div className="flex items-center gap-1.5">
                    <TeamBadge team={awayTeam} size="xs" />
                    <span className="font-display text-base leading-none text-white">
                      {awayTeam.shortName}
                    </span>
                    {game.mode === 'ai' && game.userSide === 'away' && (
                      <span className="rounded bg-sky-400/20 px-1 text-[11px] font-bold text-sky-300">
                        TÚ
                      </span>
                    )}
                  </div>
                </td>
                {Array.from({ length: displayInnings }, (_, i) => {
                  const val = game.away.inningScores[i];
                  const active = !game.isFinished && game.inning === i + 1 && game.half === 'top';
                  return (
                    <td
                      key={i}
                      className={`py-0.5 ${
                        active ? 'rounded bg-amber-400/20 font-bold text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {val !== undefined ? val : '-'}
                    </td>
                  );
                })}
                <td className="border-l border-slate-700 pl-2 text-sm font-bold text-amber-300 sm:pl-2.5">
                  {game.away.runs}
                </td>
                <td className="pl-1.5 text-emerald-300 sm:pl-2">{game.away.hits}</td>
                <td className="pl-1.5 text-slate-300 sm:pl-2">{game.away.errors}</td>
              </tr>
              <tr className="border-t border-slate-800/80">
                <td className="py-1 pr-2.5 text-left font-sans sm:pr-3">
                  <div className="flex items-center gap-1.5">
                    <TeamBadge team={homeTeam} size="xs" />
                    <span className="font-display text-base leading-none text-white">
                      {homeTeam.shortName}
                    </span>
                    {game.mode === 'ai' && game.userSide === 'home' && (
                      <span className="rounded bg-amber-400/20 px-1 text-[11px] font-bold text-amber-300">
                        TÚ
                      </span>
                    )}
                  </div>
                </td>
                {Array.from({ length: displayInnings }, (_, i) => {
                  const val = game.home.inningScores[i];
                  const active =
                    !game.isFinished && game.inning === i + 1 && game.half === 'bottom';
                  const skippedFinalBottom =
                    val === undefined &&
                    game.isFinished &&
                    game.winnerSide === 'home' &&
                    game.half === 'top' &&
                    i + 1 === game.inning;
                  return (
                    <td
                      key={i}
                      className={`py-0.5 ${
                        active ? 'rounded bg-amber-400/20 font-bold text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {val !== undefined ? val : skippedFinalBottom ? 'X' : '-'}
                    </td>
                  );
                })}
                <td className="border-l border-slate-700 pl-2 text-sm font-bold text-amber-300 sm:pl-2.5">
                  {game.home.runs}
                </td>
                <td className="pl-1.5 text-emerald-300 sm:pl-2">{game.home.hits}</td>
                <td className="pl-1.5 text-slate-300 sm:pl-2">{game.home.errors}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Banner flotante del resultado efectivo */}
        {lastPlay && (
          <div
            key={`banner-${playPulseKey}`}
            className={`rounded-full px-4 py-0.5 text-center shadow-lg backdrop-blur-md ${
              cartoonMode ? 'border-2' : 'border'
            } ${
              lastPlay.isJoker
                ? 'border-fuchsia-200 bg-fuchsia-600 text-white'
                : isHr || game.isWalkOff
                  ? 'animate-pulse-glow border-amber-300 bg-amber-400 text-slate-950'
                  : isHit
                    ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                    : isWalk || isEvent
                      ? 'border-sky-300 bg-sky-400 text-slate-950'
                      : isOut
                        ? 'border-rose-300/70 bg-rose-950/95 text-rose-100'
                        : 'border-slate-500 bg-slate-900/95 text-white'
            }`}
          >
            <span className="font-display text-sm tracking-wider sm:text-base">
              {bannerLabel}
              {lastPlay.runsScored > 0 ? ` • +${lastPlay.runsScored} C` : ''}
              {game.isWalkOff ? ' • ¡WALK-OFF!' : ''}
            </span>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
