import { ArrowRight, Crosshair, Gamepad2, Shield, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTeamById } from '../data/leagueTeams';
import {
  ALL_FIELDER_ROLES,
  computeBallArcProfile,
  computeLiveRunners,
  computePortraitCameraX,
  FIELD_GEOM,
  FIELD_INITIAL_POSITIONS,
  getBasePoint,
  resolveFieldingPlay,
  sampleBallState,
  selectInitialFielder,
  type BaseTarget,
  type LiveFieldingOutcome,
  type LiveRunnerVisual,
  type PendingFieldingPlay,
} from '../engine/fieldingEngine';
import { getCurrentBatter } from '../engine/gameEngine';
import { useGamepad, type GamepadInputFrame } from '../hooks/useGamepad';
import { useViewportMode } from '../hooks/useViewportMode';
import type { AiSpeed } from '../types/baseball';
import { playMittPopSound } from '../utils/sound';
import { clientToSvgPoint } from '../utils/svgPointer';
import type { FielderRole, Point } from '../utils/playChoreography';
import { TeamBadge } from './TeamBadge';

interface ShowFieldingViewProps {
  pending: PendingFieldingPlay;
  soundEnabled: boolean;
  aiSpeed: AiSpeed;
  modalBlocked: boolean;
  onResolve: (outcome: LiveFieldingOutcome) => void;
}

type FieldingStage = 'chase' | 'holding' | 'throwing' | 'done';

const FIELDER_SPEED_PX_PER_SEC = 235;
const THROW_SPEED_PX_PER_SEC = 760;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Vista aérea interactiva de fildeo estilo MLB The Show a 60 FPS sobre el estadio anime.
 * Permite perseguir elevados/roletazos con Ratón, WASD/Flechas o Gamepad, lanzarse de cabeza
 * y tirar manualmente a 1B, 2B, 3B o Home compitiendo contra los corredores en vivo.
 */
export function ShowFieldingView({
  pending,
  soundEnabled,
  aiSpeed,
  modalBlocked,
  onResolve,
}: ShowFieldingViewProps) {
  const { baseState, feedback, landing, expectedCode, userIsFielding } = pending;
  const awayTeam = getTeamById(baseState.away.teamId);
  const homeTeam = getTeamById(baseState.home.teamId);
  const battingTeam = baseState.half === 'top' ? awayTeam : homeTeam;
  const fieldingTeam = baseState.half === 'top' ? homeTeam : awayTeam;
  const batter = getCurrentBatter(baseState);
  const batterSpeed = batter.ratings?.speed ?? 72;

  const arcProfile = useMemo(
    () => computeBallArcProfile(expectedCode, feedback.launchAngle, feedback.exitVelo, landing),
    [expectedCode, feedback.launchAngle, feedback.exitVelo, landing],
  );

  const initialRole = useMemo(
    () => selectInitialFielder(arcProfile.land, arcProfile.isAirBall),
    [arcProfile],
  );

  const { isMobile, isPortrait, isCompactLandscape, isTouchCoarse } = useViewportMode();
  const isResponsiveFielding = isMobile || isTouchCoarse;
  const autoChaseFielder = userIsFielding && isResponsiveFielding;
  const useTouchCopy = isResponsiveFielding;

  const [stage, setStage] = useState<FieldingStage>('chase');
  const [activePos, setActivePos] = useState<Point>(() => ({
    ...FIELD_INITIAL_POSITIONS[initialRole],
  }));
  const [ballRender, setBallRender] = useState<{
    x: number;
    y: number;
    z: number;
    visible: boolean;
    landed: boolean;
  }>({
    x: FIELD_GEOM.HOME.x,
    y: FIELD_GEOM.HOME.y,
    z: 4,
    visible: true,
    landed: false,
  });
  const [liveRunners, setLiveRunners] = useState<LiveRunnerVisual[]>(() =>
    computeLiveRunners({
      baseState,
      batterId: batter.id,
      batterNumber: batter.number,
      batterSpeed,
      elapsedMs: 0,
      isAirBall: arcProfile.isAirBall,
      ballLanded: false,
      hangTimeMs: arcProfile.hangTimeMs,
      expectedCode,
    }),
  );
  const [isDiving, setIsDiving] = useState(false);
  const [inCatchRadius, setInCatchRadius] = useState(false);
  const [queuedThrow, setQueuedThrow] = useState<BaseTarget | null>(null);
  const [portraitCamX, setPortraitCamX] = useState<number>(330);
  const [bannerMsg, setBannerMsg] = useState<string | null>(
    userIsFielding
      ? autoChaseFielder
        ? 'Fildeador automático • Elige a qué base tirar'
        : '¡Persigue la bola! (Ratón / WASD / Stick • Espacio: Lance)'
      : null,
  );
  const [resolvedOutcome, setResolvedOutcome] = useState<LiveFieldingOutcome | null>(null);

  const stageRef = useRef<FieldingStage>('chase');
  stageRef.current = stage;
  const startTimeRef = useRef<number>(performance.now());
  const posRef = useRef<Point>({ ...FIELD_INITIAL_POSITIONS[initialRole] });
  const pointerTargetRef = useRef<Point | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');
  const queuedThrowRef = useRef<BaseTarget | null>(null);
  const portraitCamXRef = useRef<number>(330);
  const keysRef = useRef<Set<string>>(new Set());
  const gamepadVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const diveUntilRef = useRef<number>(0);
  const diveVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pickupTimeRef = useRef<number | null>(null);
  const throwStateRef = useRef<{
    target: BaseTarget;
    from: Point;
    to: Point;
    startMs: number;
    durationMs: number;
  } | null>(null);
  const doneTriggeredRef = useRef(false);

  const smartDefaultBase: BaseTarget =
    baseState.bases.first && baseState.outs < 2 ? 'second' : 'first';

  const finishWithOutcome = useCallback(
    (outcome: LiveFieldingOutcome) => {
      if (doneTriggeredRef.current) return;
      doneTriggeredRef.current = true;
      stageRef.current = 'done';
      setStage('done');
      setResolvedOutcome(outcome);
      setBannerMsg(outcome.playSummary);
      const pauseMs = aiSpeed === 'fast' ? 680 : 1150;
      window.setTimeout(() => {
        onResolve(outcome);
      }, pauseMs);
    },
    [aiSpeed, onResolve],
  );

  const executeThrow = useCallback(
    (target: BaseTarget) => {
      if (stageRef.current !== 'holding' || doneTriggeredRef.current) return;
      queuedThrowRef.current = null;
      setQueuedThrow(null);
      const from = { ...posRef.current };
      const to = getBasePoint(target);
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const durationMs = Math.max(220, Math.round((dist / THROW_SPEED_PX_PER_SEC) * 1000));
      const now = performance.now();
      throwStateRef.current = {
        target,
        from,
        to,
        startMs: now,
        durationMs,
      };
      stageRef.current = 'throwing';
      setStage('throwing');
      setBannerMsg(
        `¡Tiro a ${target === 'first' ? '1ª' : target === 'second' ? '2ª' : target === 'third' ? '3ª' : 'Home'}!`,
      );
      playMittPopSound(soundEnabled, false);
    },
    [soundEnabled],
  );

  const handleSelectThrowBase = useCallback(
    (target: BaseTarget) => {
      if (!userIsFielding || doneTriggeredRef.current) return;
      if (stageRef.current === 'holding') {
        executeThrow(target);
        return;
      }
      if (stageRef.current === 'chase' && autoChaseFielder) {
        queuedThrowRef.current = target;
        setQueuedThrow(target);
        const baseLabel =
          target === 'first'
            ? '1ª'
            : target === 'second'
              ? '2ª'
              : target === 'third'
                ? '3ª'
                : 'Home';
        setBannerMsg(`Tiro preparado a ${baseLabel} — fildeador corriendo por la bola`);
      }
    },
    [userIsFielding, autoChaseFielder, executeThrow],
  );

  const triggerDive = useCallback(() => {
    if (!userIsFielding || autoChaseFielder || stageRef.current !== 'chase' || modalBlocked) return;
    const now = performance.now();
    if (now < diveUntilRef.current + 300) return;

    const elapsed = now - startTimeRef.current;
    const ball = sampleBallState(arcProfile, elapsed);
    const goal = pointerTargetRef.current ?? { x: ball.x, y: ball.y };
    const dx = goal.x - posRef.current.x;
    const dy = goal.y - posRef.current.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    diveVecRef.current = { x: dx / len, y: dy / len };
    diveUntilRef.current = now + 380;
    setIsDiving(true);
    window.setTimeout(() => setIsDiving(false), 380);
  }, [userIsFielding, modalBlocked, arcProfile]);

  // Teclado para movimiento, lance y tiros a base
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalBlocked || doneTriggeredRef.current) return;
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
        keysRef.current.add(code);
        return;
      }

      if (userIsFielding && stageRef.current === 'holding') {
        if (code === 'Digit1') executeThrow('first');
        else if (code === 'Digit2') executeThrow('second');
        else if (code === 'Digit3') executeThrow('third');
        else if (code === 'Digit4') executeThrow('home');
        else if (code === 'Space') {
          e.preventDefault();
          executeThrow(smartDefaultBase);
        }
        return;
      }

      if (userIsFielding && stageRef.current === 'chase' && code === 'Space') {
        e.preventDefault();
        triggerDive();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [modalBlocked, userIsFielding, smartDefaultBase, executeThrow, triggerDive]);

  // Gamepad para movimiento, lance y tiros a base
  const handleGamepadFrame = useCallback(
    (frame: GamepadInputFrame) => {
      if (modalBlocked || doneTriggeredRef.current) return;
      gamepadVecRef.current = { x: frame.moveX, y: frame.moveY };

      if (!userIsFielding) return;
      if (stageRef.current === 'holding') {
        if (frame.justPressed.has(1)) executeThrow('first'); // B
        else if (frame.justPressed.has(3)) executeThrow('second'); // Y
        else if (frame.justPressed.has(2)) executeThrow('third'); // X
        else if (frame.justPressed.has(0)) executeThrow('home'); // A
        else if (frame.justPressed.has(5)) executeThrow(smartDefaultBase); // RB
      } else if (stageRef.current === 'chase' && (frame.justPressed.has(0) || frame.justPressed.has(5))) {
        triggerDive();
      }
    },
    [modalBlocked, userIsFielding, smartDefaultBase, executeThrow, triggerDive],
  );

  const { connected: gamepadConnected } = useGamepad(!modalBlocked, handleGamepadFrame);

  // Bucle principal de simulación 60 FPS (pelota, corredor, fildeador y tiros)
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    startTimeRef.current = lastNow;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = now - startTimeRef.current;

      // Actualizar avance en vivo del bateador-corredor y de todos los corredores previos en base
      const ballAtFrame = sampleBallState(arcProfile, elapsed);
      setLiveRunners(
        computeLiveRunners({
          baseState,
          batterId: batter.id,
          batterNumber: batter.number,
          batterSpeed,
          elapsedMs: elapsed,
          isAirBall: arcProfile.isAirBall,
          ballLanded: stageRef.current !== 'chase' || ballAtFrame.landed,
          hangTimeMs: arcProfile.hangTimeMs,
          expectedCode,
        }),
      );

      let focusX = posRef.current.x;

      if (stageRef.current === 'chase') {
        const ball = ballAtFrame;
        setBallRender({
          x: ball.x,
          y: ball.y,
          z: ball.z,
          visible: true,
          landed: ball.landed,
        });

        // Mover fildeador activo
        let vx = 0;
        let vy = 0;
        const divingNow = now < diveUntilRef.current;

        if (userIsFielding && !autoChaseFielder) {
          if (divingNow) {
            vx = diveVecRef.current.x * 1.72;
            vy = diveVecRef.current.y * 1.72;
          } else {
            const keys = keysRef.current;
            if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
            if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
            if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1;
            if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1;

            if (vx !== 0 || vy !== 0) {
              const mag = Math.hypot(vx, vy);
              vx /= mag;
              vy /= mag;
            } else if (
              Math.abs(gamepadVecRef.current.x) > 0.05 ||
              Math.abs(gamepadVecRef.current.y) > 0.05
            ) {
              vx = gamepadVecRef.current.x;
              vy = gamepadVecRef.current.y;
            } else if (pointerTargetRef.current) {
              const dx = pointerTargetRef.current.x - posRef.current.x;
              const dy = pointerTargetRef.current.y - posRef.current.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 6) {
                vx = dx / dist;
                vy = dy / dist;
              }
            }
          }
        } else {
          // Persecución automática (defensa IA o modo responsivo móvil)
          const chaseTarget =
            expectedCode === '1B' || expectedCode === '2B' || expectedCode === '3B'
              ? ball.landed
                ? { x: ball.x, y: ball.y }
                : arcProfile.rollEnd
              : ball.landed
                ? { x: ball.x, y: ball.y }
                : arcProfile.land;
          const dx = chaseTarget.x - posRef.current.x;
          const dy = chaseTarget.y - posRef.current.y;
          const dist = Math.hypot(dx, dy);
          const chaseSpeedScale = autoChaseFielder
            ? expectedCode === '3B'
              ? 0.7
              : expectedCode === '2B'
                ? 0.78
                : expectedCode === '1B'
                  ? 0.88
                  : 1.08
            : expectedCode === '3B'
              ? 0.62
              : expectedCode === '2B'
                ? 0.72
                : expectedCode === '1B'
                  ? 0.85
                  : 1.05;
          if (dist > 4) {
            vx = (dx / dist) * chaseSpeedScale;
            vy = (dy / dist) * chaseSpeedScale;
          }
        }

        const nextPos = {
          x: clamp(posRef.current.x + vx * FIELDER_SPEED_PX_PER_SEC * dt, 90, 1110),
          y: clamp(posRef.current.y + vy * FIELDER_SPEED_PX_PER_SEC * dt, 185, 650),
        };
        posRef.current = nextPos;
        setActivePos(nextPos);
        focusX = ball.x * 0.65 + nextPos.x * 0.35;

        const catchRadius = divingNow ? 40 : 28;
        const distToBall = Math.hypot(ball.x - nextPos.x, ball.y - nextPos.y);
        const canScoopGrounder = ball.landed && distToBall <= catchRadius;
        const canCatchAir = !ball.landed && ball.z <= 28 && distToBall <= catchRadius;
        const distToDrop = Math.hypot(arcProfile.land.x - nextPos.x, arcProfile.land.y - nextPos.y);
        setInCatchRadius(distToDrop <= 32 || distToBall <= catchRadius);

        if (canCatchAir) {
          playMittPopSound(soundEnabled, true);
          const airOutcome = resolveFieldingPlay({
            baseState,
            caughtInAir: true,
            isDivingCatch: divingNow,
            catchPoint: { x: ball.x, y: ball.y },
            pickupTimeMs: elapsed,
            throwTarget: null,
            throwArriveMs: null,
            batterSpeedRating: batterSpeed,
          });
          setBallRender((b) => ({ ...b, visible: false }));
          finishWithOutcome(airOutcome);
          return;
        }

        if (canScoopGrounder) {
          playMittPopSound(soundEnabled, false);
          pickupTimeRef.current = elapsed;
          stageRef.current = 'holding';
          setStage('holding');
          setBallRender({ x: nextPos.x, y: nextPos.y, z: 6, visible: false, landed: true });

          if (!userIsFielding) {
            window.setTimeout(() => {
              executeThrow(smartDefaultBase);
            }, 180);
          } else if (autoChaseFielder && queuedThrowRef.current) {
            const queued = queuedThrowRef.current;
            queuedThrowRef.current = null;
            setQueuedThrow(null);
            window.setTimeout(() => {
              executeThrow(queued);
            }, 120);
          } else {
            setBannerMsg(
              useTouchCopy
                ? '¡BOLA EN GUANTE! Toca la base para tirar'
                : '¡BOLA EN GUANTE! Elige a qué base tirar (1/2/3/4, Clic o Espacio)',
            );
            // Respaldo para evitar bloqueo si el jugador no presiona tecla tras unos segundos
            window.setTimeout(() => {
              if (stageRef.current === 'holding' && !doneTriggeredRef.current) {
                executeThrow(smartDefaultBase);
              }
            }, isResponsiveFielding ? 3200 : 2600);
          }
        }
      } else if (stageRef.current === 'holding') {
        focusX = posRef.current.x * 0.65 + 600 * 0.35;
      } else if (stageRef.current === 'throwing' && throwStateRef.current) {
        const th = throwStateRef.current;
        const t = clamp((now - th.startMs) / th.durationMs, 0, 1);
        const bx = th.from.x + (th.to.x - th.from.x) * t;
        const by = th.from.y + (th.to.y - th.from.y) * t;
        const bz = Math.sin(t * Math.PI) * 32;
        setBallRender({ x: bx, y: by, z: bz, visible: true, landed: false });
        focusX = bx;

        if (t >= 1) {
          playMittPopSound(soundEnabled, true);
          const throwArriveElapsed = th.startMs + th.durationMs - startTimeRef.current;
          const groundOutcome = resolveFieldingPlay({
            baseState,
            caughtInAir: false,
            isDivingCatch: false,
            catchPoint: posRef.current,
            pickupTimeMs: pickupTimeRef.current,
            throwTarget: th.target,
            throwArriveMs: throwArriveElapsed,
            batterSpeedRating: batterSpeed,
          });
          setBallRender((b) => ({ ...b, visible: false }));
          finishWithOutcome(groundOutcome);
          return;
        }
      }

      if (isPortrait) {
        const targetCamX = computePortraitCameraX(focusX);
        const alpha = Math.min(1, dt * 6.5);
        portraitCamXRef.current += (targetCamX - portraitCamXRef.current) * alpha;
        setPortraitCamX(portraitCamXRef.current);
      }

      if (stageRef.current !== 'done') {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    arcProfile,
    baseState,
    batter.id,
    batter.number,
    batterSpeed,
    expectedCode,
    soundEnabled,
    userIsFielding,
    autoChaseFielder,
    isResponsiveFielding,
    isPortrait,
    smartDefaultBase,
    executeThrow,
    finishWithOutcome,
    useTouchCopy,
  ]);

  const setPointerGoalFromEvent = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const pt = clientToSvgPoint(svg, clientX, clientY);
    pointerTargetRef.current = { x: clamp(pt.x, 90, 1110), y: clamp(pt.y, 185, 650) };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    lastPointerTypeRef.current = e.pointerType;
    if (!userIsFielding || autoChaseFielder || stageRef.current !== 'chase') return;
    if (e.pointerType === 'touch') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si no soporta captura
      }
    }
    setPointerGoalFromEvent(e.currentTarget, e.clientX, e.clientY);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!userIsFielding || autoChaseFielder || stageRef.current !== 'chase') return;
    setPointerGoalFromEvent(e.currentTarget, e.clientX, e.clientY);
  };

  const handleSvgPointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Sin captura activa
    }
  };

  const handleSvgClick = () => {
    if (!userIsFielding || autoChaseFielder) return;
    if (lastPointerTypeRef.current === 'touch') return;
    if (stageRef.current === 'chase') {
      triggerDive();
    }
  };

  const renderFielderMarker = (role: FielderRole) => {
    const isControlled = role === initialRole;
    const pt = isControlled ? activePos : FIELD_INITIAL_POSITIONS[role];

    return (
      <g
        key={role}
        transform={`translate(${pt.x}, ${pt.y})`}
        style={{ pointerEvents: 'none' }}
      >
        {isControlled && (
          <>
            <circle
              cx="0"
              cy="4"
              r={isDiving ? 28 : 22}
              fill={stage === 'holding' ? 'rgba(74, 222, 128, 0.2)' : 'rgba(56, 189, 248, 0.18)'}
              stroke={stage === 'holding' ? '#4ade80' : '#38bdf8'}
              strokeWidth="2.5"
            />
            {isDiving && (
              <ellipse cx="-10" cy="4" rx="22" ry="7" fill="rgba(255,255,255,0.28)" />
            )}
          </>
        )}
        <ellipse cx="0" cy="8" rx="11" ry="4" fill="rgba(4,10,20,0.48)" />
        {/* Figura anime simplificada vista aérea */}
        <path
          d="M -9 -8 C -9 -14, 9 -14, 9 -8 L 7 4 L -7 4 Z"
          fill={fieldingTeam.primaryColor}
          stroke="#070b14"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="0" cy="-14" r="6" fill={fieldingTeam.accentColor} stroke="#070b14" strokeWidth="1.6" />
        <circle cx="-9" cy="-2" r="4" fill="#92400e" stroke="#070b14" strokeWidth="1.2" />
        <text
          x="0"
          y="18"
          textAnchor="middle"
          fill={isControlled ? '#fef08a' : '#e2e8f0'}
          fontSize="10"
          fontWeight="900"
          stroke="#070b14"
          strokeWidth="0.6"
        >
          {role}
        </text>
      </g>
    );
  };

  const baseButtons: { id: BaseTarget; label: string; keyHint: string; pos: Point }[] = [
    { id: 'first', label: '1B', keyHint: '1 / B', pos: FIELD_GEOM.FIRST },
    { id: 'second', label: '2B', keyHint: '2 / Y', pos: FIELD_GEOM.SECOND },
    { id: 'third', label: '3B', keyHint: '3 / X', pos: FIELD_GEOM.THIRD },
    { id: 'home', label: 'HOME', keyHint: '4 / A', pos: FIELD_GEOM.HOME },
  ];

  const handleAutoAdvance = () => {
    const autoOutcome = resolveFieldingPlay({
      baseState,
      caughtInAir: expectedCode === 'FO' || expectedCode === 'PO' || expectedCode === 'SF',
      isDivingCatch: false,
      catchPoint: arcProfile.land,
      pickupTimeMs: arcProfile.hangTimeMs,
      throwTarget: 'first',
      throwArriveMs: expectedCode === 'GO' || expectedCode === 'DP' ? 2100 : 4600,
      batterSpeedRating: batterSpeed,
    });
    finishWithOutcome(autoOutcome);
  };

  const fieldSvg = (
    <svg
      viewBox={isPortrait ? `${portraitCamX.toFixed(1)} 0 540 720` : '0 0 1200 720'}
      preserveAspectRatio="xMidYMid slice"
      onPointerDown={handleSvgPointerDown}
      onPointerMove={handleSvgPointerMove}
      onPointerUp={handleSvgPointerUpOrCancel}
      onPointerCancel={handleSvgPointerUpOrCancel}
      onClick={handleSvgClick}
      className={`block w-full touch-none select-none ${
        autoChaseFielder ? 'cursor-default' : 'cursor-crosshair'
      } ${
        isPortrait
          ? 'h-full'
          : isCompactLandscape
            ? 'h-[calc(100dvh-48px)]'
            : 'h-[calc(100dvh-56px)]'
      }`}
    >
      <image
        href="/art/anime-stadium-field.png"
        x="0"
        y="0"
        width="1200"
        height="720"
        preserveAspectRatio="xMidYMid slice"
      />

      {/* Anillo de caída de la pelota (cambia a verde cuando entras en radio) */}
      {stage === 'chase' && !ballRender.landed && (
        <g transform={`translate(${arcProfile.land.x}, ${arcProfile.land.y})`} style={{ pointerEvents: 'none' }}>
          <ellipse
            cx="0"
            cy="0"
            rx="28"
            ry="14"
            fill={inCatchRadius ? 'rgba(74, 222, 128, 0.24)' : 'rgba(251, 191, 36, 0.16)'}
            stroke={inCatchRadius ? '#4ade80' : '#fbbf24'}
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <ellipse cx="0" cy="0" rx="9" ry="4.5" fill={inCatchRadius ? '#4ade80' : '#fde047'} />
        </g>
      )}

      {/* Todos los fildeadores */}
      {ALL_FIELDER_ROLES.map((role) => renderFielderMarker(role))}

      {/* Bateador-corredor y todos los corredores previos en vivo */}
      {liveRunners
        .filter((r) => !r.scored)
        .map((r) => (
          <g
            key={r.id}
            transform={`translate(${r.pos.x}, ${r.pos.y})`}
            style={{ pointerEvents: 'none' }}
          >
            <ellipse cx="0" cy="6" rx="10" ry="4" fill="rgba(4,10,20,0.52)" />
            <circle
              cx="0"
              cy="-9"
              r="12"
              fill="rgba(251, 191, 36, 0.16)"
              stroke="#fef08a"
              strokeWidth="1.4"
            />
            <circle
              cx="0"
              cy="-7"
              r="7.5"
              fill={battingTeam.primaryColor}
              stroke="#070b14"
              strokeWidth="1.8"
            />
            <circle
              cx="0"
              cy="-15"
              r="5"
              fill={battingTeam.accentColor}
              stroke="#070b14"
              strokeWidth="1.5"
            />
            <text
              x="0"
              y="17"
              textAnchor="middle"
              fill="#fef08a"
              fontSize="9.5"
              fontWeight="900"
              stroke="#070b14"
              strokeWidth="0.6"
            >
              #{r.playerNumber}
            </text>
          </g>
        ))}

      {/* Pelota animada con sombra proyectada sobre el césped */}
      {ballRender.visible && (
        <g style={{ pointerEvents: 'none' }}>
          <ellipse
            cx={ballRender.x}
            cy={ballRender.y}
            rx={5.5}
            ry={2.8}
            fill="rgba(4,10,20,0.48)"
          />
          <circle
            cx={ballRender.x}
            cy={ballRender.y - ballRender.z}
            r={5.5 + Math.min(4, ballRender.z * 0.03)}
            fill="#ffffff"
            stroke="#dc2626"
            strokeWidth="1.5"
          />
        </g>
      )}

      {/* Estela de tiro si está lanzando */}
      {stage === 'throwing' && throwStateRef.current && (
        <line
          x1={throwStateRef.current.from.x}
          y1={throwStateRef.current.from.y - 8}
          x2={ballRender.x}
          y2={ballRender.y - ballRender.z}
          stroke="#38bdf8"
          strokeWidth="3"
          strokeDasharray="6 4"
          opacity="0.7"
          style={{ pointerEvents: 'none' }}
        />
      )}

      {/* Blancos de tiro sobre las 4 bases (disponibles al correr en móvil o al tener la pelota) */}
      {((userIsFielding && stage === 'holding') || (autoChaseFielder && stage === 'chase')) && (
        <g>
          {baseButtons.map((b) => {
            const isQueued = b.id === queuedThrow;
            const isSuggested = b.id === smartDefaultBase && !queuedThrow;
            const fill = isQueued ? '#34d399' : isSuggested ? '#f59e0b' : '#0f172a';
            const textColor = isQueued || isSuggested ? '#09111e' : '#f8fafc';
            return (
              <g
                key={b.id}
                transform={`translate(${b.pos.x}, ${b.pos.y - 26})`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.pointerType !== 'mouse' || e.button === 0) {
                    handleSelectThrowBase(b.id);
                  }
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (e.detail === 0) handleSelectThrowBase(b.id);
                }}
                className="cursor-pointer"
              >
                <rect
                  x={isResponsiveFielding ? -32 : -26}
                  y={isResponsiveFielding ? -16 : -14}
                  width={isResponsiveFielding ? 64 : 52}
                  height={isResponsiveFielding ? 32 : 26}
                  rx="8"
                  fill={fill}
                  stroke="#f8fafc"
                  strokeWidth={isQueued ? '2.4' : '1.8'}
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill={textColor}
                  fontSize={isResponsiveFielding ? 14 : 12}
                  fontWeight="900"
                >
                  {b.label}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );

  const hudControlsContent = resolvedOutcome ? (
    <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
      <Sparkles className="h-4 w-4 shrink-0" />
      <span>{resolvedOutcome.playSummary}</span>
    </div>
  ) : autoChaseFielder ? (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-extrabold tracking-wider uppercase">
        <span
          className={`flex items-center gap-1 ${
            stage === 'holding'
              ? 'text-emerald-300'
              : stage === 'throwing'
                ? 'text-sky-300'
                : 'text-sky-300'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          {stage === 'holding'
            ? '¡Bola en Guante! Tirar a Base'
            : stage === 'throwing'
              ? 'Lanzando a base...'
              : `${initialRole} corre automático`}
        </span>
        {stage === 'chase' && (
          <span className={queuedThrow ? 'text-emerald-300' : 'text-amber-300'}>
            {queuedThrow
              ? `Pre-tiro: ${
                  queuedThrow === 'first'
                    ? '1B'
                    : queuedThrow === 'second'
                      ? '2B'
                      : queuedThrow === 'third'
                        ? '3B'
                        : 'HOME'
                }`
              : 'Elige base de tiro'}
          </span>
        )}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {baseButtons.map((b) => {
          const isQueued = b.id === queuedThrow;
          const isSuggested = b.id === smartDefaultBase && !queuedThrow;
          return (
            <button
              key={b.id}
              type="button"
              disabled={stage === 'throwing'}
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse' || e.button === 0) {
                  e.preventDefault();
                  handleSelectThrowBase(b.id);
                }
              }}
              onClick={(e) => {
                if (e.detail === 0) handleSelectThrowBase(b.id);
              }}
              className={`min-h-[48px] cursor-pointer touch-manipulation rounded-xl border py-2 text-center transition active:scale-[0.97] disabled:opacity-60 ${
                isQueued
                  ? 'border-emerald-200 bg-emerald-400 font-black text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                  : isSuggested
                    ? 'border-amber-300 bg-amber-400 font-black text-slate-950'
                    : 'border-slate-700 bg-slate-900 font-bold text-slate-100 hover:bg-slate-800'
              }`}
            >
              <div className="text-sm">{b.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  ) : userIsFielding ? (
    stage === 'holding' ? (
      <div>
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-emerald-300 uppercase">
          <Crosshair className="h-3.5 w-3.5" /> Tirar a Base
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {baseButtons.map((b) => (
            <button
              key={b.id}
              type="button"
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse' || e.button === 0) {
                  e.preventDefault();
                  executeThrow(b.id);
                }
              }}
              onClick={(e) => {
                if (e.detail === 0) executeThrow(b.id);
              }}
              className={`cursor-pointer touch-manipulation rounded-xl border py-2 text-center transition active:scale-[0.97] ${
                isPortrait ? 'min-h-[48px]' : ''
              } ${
                b.id === smartDefaultBase
                  ? 'border-amber-300 bg-amber-400 font-black text-slate-950'
                  : 'border-slate-700 bg-slate-900 font-bold text-slate-100 hover:bg-slate-800'
              }`}
            >
              <div className={isPortrait ? 'text-sm' : 'text-xs'}>{b.label}</div>
              {!useTouchCopy && <div className="text-[9px] opacity-80">{b.keyHint}</div>}
            </button>
          ))}
        </div>
      </div>
    ) : (
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
          <span className="flex items-center gap-1">
            <Shield className="h-3.5 w-3.5" /> Controlando: {initialRole}
          </span>
          <span className={inCatchRadius ? 'text-emerald-300' : 'text-amber-300'}>
            {inCatchRadius ? '¡En Zona!' : 'Corre'}
          </span>
        </div>
        <button
          type="button"
          disabled={stage !== 'chase'}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || e.button === 0) {
              e.preventDefault();
              triggerDive();
            }
          }}
          onClick={(e) => {
            if (e.detail === 0) triggerDive();
          }}
          className={`flex w-full cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-sky-400 font-extrabold text-slate-950 transition hover:bg-sky-300 active:scale-[0.98] disabled:opacity-50 ${
            isPortrait ? 'min-h-[48px] py-2.5 text-sm' : 'py-2 text-xs'
          }`}
        >
          {useTouchCopy
            ? '¡Lanzarse de Cabeza!'
            : '¡Lanzarse de Cabeza! (Clic / Espacio / RB)'}
        </button>
      </div>
    )
  ) : (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse' || e.button === 0) {
          e.preventDefault();
          handleAutoAdvance();
        }
      }}
      onClick={(e) => {
        if (e.detail === 0) handleAutoAdvance();
      }}
      className={`flex w-full cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-amber-400 font-extrabold text-slate-950 hover:bg-amber-300 ${
        isPortrait ? 'min-h-[46px] py-2.5 text-sm' : 'py-2 text-xs'
      }`}
    >
      Continuar al Siguiente Turno <ArrowRight className="h-3.5 w-3.5" />
    </button>
  );

  if (isPortrait) {
    return (
      <div className="relative flex h-[calc(100dvh-48px)] w-full flex-col overflow-hidden bg-[#040914]">
        {/* Cabecera Compacta de Fildeo + Banner */}
        <div className="shrink-0 border-b border-slate-800 bg-[#06101ef2] px-3 py-1.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <TeamBadge team={fieldingTeam} size="xs" />
              <span className="font-display truncate text-base text-white">
                {userIsFielding
                  ? `FILDEO • ${fieldingTeam.shortName}`
                  : `EN JUEGO • ${battingTeam.shortName}`}
              </span>
            </div>
            <span className="font-mono-stats shrink-0 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              {feedback.exitVelo ?? 92} MPH • {feedback.launchAngle ?? 18}°
            </span>
          </div>
          {bannerMsg && (
            <div className="mt-1 truncate text-center text-[11px] font-extrabold tracking-wide text-amber-300">
              {bannerMsg}
            </div>
          )}
        </div>

        {/* Campo Aéreo Completo en Encuadre Portrait */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#040914]">
          {fieldSvg}
        </div>

        {/* Controles Táctiles Inferiores */}
        <div className="pb-safe shrink-0 border-t border-amber-400/30 bg-[#06101ef5] px-3 pt-2.5 backdrop-blur-md">
          {hudControlsContent}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#040914] ${
        isCompactLandscape ? 'h-[calc(100dvh-48px)]' : 'h-[calc(100dvh-56px)]'
      }`}
    >
      {fieldSvg}

      {/* SCOREBUG SUPERIOR IZQUIERDO */}
      <div className="pointer-events-none absolute top-3 left-3 z-20">
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/40 bg-[#06101ed4] px-3 py-1.5 shadow-2xl backdrop-blur-md">
          <TeamBadge team={fieldingTeam} size="xs" />
          <span className="font-display text-base text-white">
            {userIsFielding ? `FILDEO • ${fieldingTeam.shortName}` : `EN JUEGO • ${battingTeam.shortName}`}
          </span>
          <span className="font-mono-stats rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
            {feedback.exitVelo ?? 92} MPH • {feedback.launchAngle ?? 18}°
          </span>
          {gamepadConnected && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
              <Gamepad2 className="h-3 w-3" /> Mando
            </span>
          )}
        </div>
      </div>

      {/* BANNER CENTRAL DE ACCIÓN / RESULTADO */}
      {bannerMsg && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-300/70 bg-slate-950/92 px-4 py-1 text-center shadow-2xl">
          <span className="font-display text-lg tracking-wider text-amber-300">{bannerMsg}</span>
        </div>
      )}

      {/* HUD TÁCTICO INFERIOR DERECHO: LANCE / TIRO A BASES / SALTAR (SI BATEAS) */}
      <div
        className={`z-20 ${
          isResponsiveFielding
            ? 'absolute right-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] w-[270px] sm:w-[300px]'
            : 'absolute right-3 bottom-3 w-[300px]'
        }`}
      >
        <div className="rounded-xl border border-amber-400/35 bg-[#06101ed9] p-3 shadow-2xl backdrop-blur-md">
          {hudControlsContent}
        </div>
      </div>
    </div>
  );
}
