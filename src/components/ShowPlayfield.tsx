import { Crosshair, Flame, Gamepad2, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getTeamById } from '../data/leagueTeams';
import {
  applyPitchBall,
  applyPitchInPlay,
  applyPitchStrike,
  applyStolenBaseAttempt,
  getCurrentBatter,
  getCurrentPitcher,
  isAiTurn,
} from '../engine/gameEngine';
import {
  createPitchPlan,
  decideAiPitch,
  decideAiSwing,
  evaluateSwing,
  evaluateTakePitch,
  getPciRadius,
  PITCH_SPECS,
  type PitchPlan,
  type SwingEvaluation,
} from '../engine/showEngine';
import type { PendingFieldingPlay } from '../engine/fieldingEngine';
import { useGamepad, type GamepadInputFrame } from '../hooks/useGamepad';
import { useViewportMode } from '../hooks/useViewportMode';
import type {
  AiSpeed,
  GameState,
  PitchType,
  PlayLogEntry,
  SwingType,
} from '../types/baseball';
import {
  playMittPopSound,
  playOrganCharge,
  playOrganInningChange,
  playOutcomeSound,
  playPerfectCrackSound,
} from '../utils/sound';
import { clientToSvgPoint, hasSignificantDrag } from '../utils/svgPointer';
import type { AnimeCutInEvent } from './AnimeCutIn';
import {
  AnimeShowBatter,
  AnimeShowCatcher,
  AnimeShowPitcher,
} from './AnimeShowCharacters';
import { TeamBadge } from './TeamBadge';

interface ShowPlayfieldProps {
  game: GameState;
  soundEnabled: boolean;
  musicEnabled: boolean;
  aiSpeed: AiSpeed;
  modalBlocked: boolean;
  onUpdateGame: (next: GameState) => void;
  onPlayInField: (next: GameState, playEvent: PlayLogEntry) => void;
  onStartFielding?: (pending: PendingFieldingPlay) => void;
  onCutIn?: (event: Omit<AnimeCutInEvent, 'id'>) => void;
  onOpenBullpen: () => void;
  onOpenBoxScore: () => void;
  onRematch?: () => void;
  onBackToMenu: () => void;
  isSeasonGame?: boolean;
}

type PitchPhase = 'idle' | 'windup' | 'flight' | 'resolved';
type MeterPhase = 'aim' | 'power' | 'accuracy';

// Coordenadas calibradas sobre public/art/anime-stadium-plate.png (1000x560)
// Zona de strike proporcional al ancho del plato (~80px) y de rodillas a pecho del bateador (~98px)
const MOUND_X = 500;
const MOUND_Y = 326;
const RELEASE_Y = 264;
const PLATE_Y = 498;
const ZONE_CX = 500;
const ZONE_CY = 414;
const ZONE_HALF_W = 40;
const ZONE_HALF_H = 49;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getMeterFeedbackLabel(accuracy: number, rawVal: number): { label: string; color: string } {
  if (accuracy >= 0.88) return { label: '¡PERFECTO!', color: '#4ade80' };
  if (accuracy >= 0.7) return { label: 'BUENO', color: '#38bdf8' };
  if (rawVal > 0.16) return { label: 'TEMPRANO', color: '#fbbf24' };
  if (rawVal < 0) return { label: 'TARDE', color: '#fb923c' };
  return { label: 'COLGADO', color: '#f43f5e' };
}

export function ShowPlayfield({
  game,
  soundEnabled,
  musicEnabled,
  aiSpeed,
  modalBlocked,
  onUpdateGame,
  onPlayInField,
  onStartFielding,
  onCutIn,
  onOpenBullpen,
  onOpenBoxScore,
  onRematch,
  onBackToMenu,
  isSeasonGame,
}: ShowPlayfieldProps) {
  const awayTeam = getTeamById(game.away.teamId);
  const homeTeam = getTeamById(game.home.teamId);
  const battingSide: 'away' | 'home' = game.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = game.half === 'top' ? 'home' : 'away';
  const battingTeam = battingSide === 'away' ? awayTeam : homeTeam;
  const fieldingTeam = fieldingSide === 'away' ? awayTeam : homeTeam;

  const batter = getCurrentBatter(game);
  const pitcher = getCurrentPitcher(game);
  const stamina = Math.round(game.pitcherStamina?.[fieldingSide] ?? 100);
  const pitchesThrown = game.pitchCount?.[fieldingSide] ?? 0;

  const isUserBatting = game.mode === 'hotseat' || battingSide === game.userSide;
  const isUserPitching = game.mode === 'hotseat' || fieldingSide === game.userSide;
  const isHotseat = game.mode === 'hotseat';

  const [pci, setPci] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [target, setTarget] = useState<{ x: number; y: number }>({ x: 0.18, y: 0.14 });
  const [swingType, setSwingType] = useState<SwingType>('normal');
  const [selectedPitch, setSelectedPitch] = useState<PitchType>('4SFB');
  const [meterPhase, setMeterPhase] = useState<MeterPhase>('aim');
  const [meterValue, setMeterValue] = useState<number>(0);
  const [lockedPower, setLockedPower] = useState<number>(0.85);
  const [pitchPhase, setPitchPhase] = useState<PitchPhase>('idle');
  const [batterSwungVisual, setBatterSwungVisual] = useState(false);
  const [impactBurstVisible, setImpactBurstVisible] = useState(false);
  const [statusCallout, setStatusCallout] = useState<string | null>(null);
  const [meterReleaseFeedback, setMeterReleaseFeedback] = useState<{
    label: string;
    color: string;
  } | null>(null);
  const [hotseatReadyToBat, setHotseatReadyToBat] = useState(false);

  const [ballPos, setBallPos] = useState<{
    x: number;
    y: number;
    shadowX: number;
    shadowY: number;
    releaseX: number;
    releaseY: number;
    scale: number;
    visible: boolean;
    ringRadius: number;
    color: string;
    isFastball: boolean;
  }>({
    x: MOUND_X,
    y: RELEASE_Y,
    shadowX: MOUND_X,
    shadowY: MOUND_Y,
    releaseX: MOUND_X,
    releaseY: RELEASE_Y,
    scale: 0.36,
    visible: false,
    ringRadius: 24,
    color: '#ffffff',
    isFastball: true,
  });

  const { isPortrait, isCompactLandscape, isTouchCoarse } = useViewportMode();

  const pciRef = useRef(pci);
  pciRef.current = pci;
  const targetRef = useRef(target);
  targetRef.current = target;
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const draggedRef = useRef(false);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const activePlanRef = useRef<PitchPlan | null>(null);
  const flightStartRef = useRef<number>(0);
  const swungThisPitchRef = useRef<boolean>(false);
  const gameRef = useRef(game);
  gameRef.current = game;
  const swingTypeRef = useRef(swingType);
  swingTypeRef.current = swingType;
  const selectedPitchRef = useRef(selectedPitch);
  selectedPitchRef.current = selectedPitch;
  const meterPhaseRef = useRef(meterPhase);
  meterPhaseRef.current = meterPhase;
  const meterValueRef = useRef(meterValue);
  meterValueRef.current = meterValue;
  const lockedPowerRef = useRef(lockedPower);
  lockedPowerRef.current = lockedPower;
  const pitchPhaseRef = useRef(pitchPhase);
  pitchPhaseRef.current = pitchPhase;

  const showStatus = useCallback((msg: string, ms = 1600) => {
    setStatusCallout(msg);
    window.setTimeout(() => {
      setStatusCallout((cur) => (cur === msg ? null : cur));
    }, ms);
  }, []);

  const flashMeterFeedback = useCallback((label: string, color: string) => {
    setMeterReleaseFeedback({ label, color });
    window.setTimeout(() => {
      setMeterReleaseFeedback((cur) => (cur?.label === label ? null : cur));
    }, 1150);
  }, []);

  const finalizePitchEvaluation = useCallback(
    (evaluation: SwingEvaluation) => {
      const curGame = gameRef.current;
      if (curGame.isFinished) return;
      const prevHalf = curGame.half;
      const prevInning = curGame.inning;
      const curFieldingTeam = getTeamById(
        curGame.half === 'top' ? curGame.home.teamId : curGame.away.teamId,
      );
      const curBattingTeam = getTeamById(
        curGame.half === 'top' ? curGame.away.teamId : curGame.home.teamId,
      );

      if (evaluation.kind === 'take') {
        playMittPopSound(soundEnabled, evaluation.feedback.isStrike);
        if (evaluation.feedback.isStrike) {
          const { nextState, playEvent } = applyPitchStrike(curGame, evaluation.feedback, false);
          onUpdateGame(nextState);
          showStatus(playEvent ? '¡PONCHE MIRANDO!' : 'Strike Cantado');
          if (playEvent) {
            playOutcomeSound('SO', soundEnabled, musicEnabled, false);
            onCutIn?.({
              label: '¡PONCHE!',
              sublabel: `${playEvent.pitcherName} abanica sin tirarle`,
              tone: 'strikeout',
              accentColor: curFieldingTeam.accentColor,
              primaryColor: curFieldingTeam.primaryColor,
            });
            if (!nextState.isFinished && (nextState.half !== prevHalf || nextState.inning !== prevInning)) {
              playOrganInningChange(musicEnabled);
            }
          }
        } else {
          const { nextState, playEvent } = applyPitchBall(curGame, evaluation.feedback);
          onUpdateGame(nextState);
          showStatus(playEvent ? 'Base por Bolas' : 'Bola');
          if (playEvent) {
            playOutcomeSound('BB', soundEnabled, musicEnabled, false);
          }
        }
        return;
      }

      if (evaluation.kind === 'whiff') {
        playMittPopSound(soundEnabled, true);
        const { nextState, playEvent } = applyPitchStrike(curGame, evaluation.feedback, false);
        onUpdateGame(nextState);
        showStatus(playEvent ? '¡PONCHE ABANICANDO!' : 'Strike Abanicando');
        if (playEvent) {
          playOutcomeSound('SO', soundEnabled, musicEnabled, false);
          onCutIn?.({
            label: '¡PONCHE!',
            sublabel: `${evaluation.feedback.mph} MPH • ${evaluation.feedback.pitchName}`,
            tone: 'strikeout',
            accentColor: curFieldingTeam.accentColor,
            primaryColor: curFieldingTeam.primaryColor,
          });
          if (!nextState.isFinished && (nextState.half !== prevHalf || nextState.inning !== prevInning)) {
            playOrganInningChange(musicEnabled);
          }
        }
        return;
      }

      if (evaluation.kind === 'foul') {
        playPerfectCrackSound(soundEnabled);
        const { nextState } = applyPitchStrike(curGame, evaluation.feedback, true);
        onUpdateGame(nextState);
        showStatus('Foul');
        return;
      }

      if (evaluation.kind === 'inPlay' && evaluation.outcomeCode) {
        const isPerfect = evaluation.feedback.contactQuality.includes('PERFECTO');
        if (isPerfect) {
          playPerfectCrackSound(soundEnabled);
        } else {
          playMittPopSound(soundEnabled, false);
        }
        setImpactBurstVisible(true);
        window.setTimeout(() => setImpactBurstVisible(false), 480);

        // Todas las bolas puestas en juego dentro del parque pasan al Fildeo Interactivo 60fps
        if (evaluation.outcomeCode !== 'HR' && onStartFielding && evaluation.landing) {
          const curFieldingSide: 'away' | 'home' = curGame.half === 'top' ? 'home' : 'away';
          const userDefends = curGame.mode === 'hotseat' || curFieldingSide === curGame.userSide;
          onStartFielding({
            baseState: curGame,
            feedback: evaluation.feedback,
            landing: evaluation.landing,
            expectedCode: evaluation.outcomeCode,
            userIsFielding: userDefends,
          });
          return;
        }

        const { nextState, playEvent } = applyPitchInPlay(
          curGame,
          evaluation.outcomeCode,
          evaluation.feedback,
          evaluation.landing,
        );

        if (nextState.isWalkOff) {
          onCutIn?.({
            label: '¡VICTORIA WALK-OFF!',
            sublabel: `${curBattingTeam.shortName} deja en el terreno al rival`,
            tone: 'walkoff',
            accentColor: curBattingTeam.accentColor,
            primaryColor: curBattingTeam.primaryColor,
          });
        } else if (playEvent.effectiveCode === 'HR') {
          onCutIn?.({
            label: playEvent.runsScored === 4 ? '¡GRAND SLAM!' : '¡JONRÓN!',
            sublabel: `${evaluation.feedback.exitVelo ?? 104} MPH • ${evaluation.feedback.distanceFt ?? 410} FT`,
            tone: 'hr',
            accentColor: curBattingTeam.accentColor,
            primaryColor: curBattingTeam.primaryColor,
          });
        } else if (isPerfect) {
          onCutIn?.({
            label: '¡PERFECTO-PERFECTO!',
            sublabel: `${evaluation.feedback.exitVelo ?? 102} MPH • ${evaluation.feedback.launchAngle ?? 20}°`,
            tone: 'perfect',
            accentColor: curBattingTeam.accentColor,
            primaryColor: curBattingTeam.primaryColor,
          });
        }

        playOutcomeSound(
          playEvent.effectiveCode,
          soundEnabled,
          musicEnabled,
          nextState.isWalkOff,
        );
        if (nextState.isWalkOff) {
          playOrganCharge(musicEnabled);
        } else if (!nextState.isFinished && (nextState.half !== prevHalf || nextState.inning !== prevInning)) {
          playOrganInningChange(musicEnabled);
        }
        onPlayInField(nextState, playEvent);
      }
    },
    [soundEnabled, musicEnabled, onUpdateGame, onPlayInField, onStartFielding, onCutIn, showStatus],
  );

  const launchPitchPlan = useCallback(
    (plan: PitchPlan) => {
      activePlanRef.current = plan;
      swungThisPitchRef.current = false;
      setPitchPhase('windup');
      setMeterPhase('aim');

      const windupMs = isAiTurn(gameRef.current) && aiSpeed === 'fast' ? 240 : 420;

      window.setTimeout(() => {
        if (gameRef.current.isFinished) return;
        setPitchPhase('flight');
        flightStartRef.current = performance.now();

        if (!isUserBatting) {
          const curGame = gameRef.current;
          const aiEval = decideAiSwing(plan, curGame, getCurrentBatter(curGame), getCurrentPitcher(curGame));
          const triggerAtMs =
            aiEval.kind === 'take' ? plan.flightMs + 40 : Math.max(180, plan.flightMs - 20);
          window.setTimeout(() => {
            if (pitchPhaseRef.current !== 'flight') return;
            if (aiEval.kind !== 'take') {
              setBatterSwungVisual(true);
              window.setTimeout(() => setBatterSwungVisual(false), 400);
            }
            setPitchPhase('resolved');
            setBallPos((b) => ({ ...b, visible: false }));
            finalizePitchEvaluation(aiEval);
            window.setTimeout(() => {
              setPitchPhase('idle');
            }, 340);
          }, triggerAtMs);
        }
      }, windupMs);
    },
    [aiSpeed, isUserBatting, finalizePitchEvaluation],
  );

  useEffect(() => {
    if (pitchPhase !== 'flight') return;
    const plan = activePlanRef.current;
    if (!plan) return;

    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - flightStartRef.current;
      const t = clamp(elapsed / plan.flightMs, 0, 1.15);

      const breakProgress = Math.pow(Math.min(1, t), 1.88);
      const normX = plan.startX + (plan.finalX - plan.startX) * breakProgress;
      const normY = plan.startY + (plan.finalY - plan.startY) * breakProgress;

      const targetPxX = ZONE_CX + normX * ZONE_HALF_W;
      const targetPxY = ZONE_CY + normY * ZONE_HALF_H;

      const depthT = Math.min(1.06, t);
      const handSign = pitcher.throws === 'L' ? -1 : 1;
      const releaseX = MOUND_X + handSign * 14;

      const px = releaseX + (targetPxX - releaseX) * depthT;
      const py =
        RELEASE_Y +
        (targetPxY - RELEASE_Y) * depthT -
        Math.sin(Math.min(1, t) * Math.PI) * 14;
      const shadowX = MOUND_X + (targetPxX - MOUND_X) * depthT;
      const shadowY = MOUND_Y + (PLATE_Y - MOUND_Y) * depthT;
      const scale = 0.28 + depthT * 0.66;
      const ringRadius = Math.max(5.5, 22 * (1 - Math.min(1, t)));

      setBallPos({
        x: px,
        y: py,
        shadowX,
        shadowY,
        releaseX,
        releaseY: RELEASE_Y,
        scale,
        visible: true,
        ringRadius,
        color: plan.spec.color,
        isFastball: plan.pitchType === '4SFB' || plan.mph >= 90,
      });

      if (isUserBatting && !swungThisPitchRef.current && t >= 1.14) {
        setPitchPhase('resolved');
        setBallPos((b) => ({ ...b, visible: false }));
        const evalRes = evaluateTakePitch(plan);
        finalizePitchEvaluation(evalRes);
        window.setTimeout(() => {
          setPitchPhase('idle');
          if (isHotseat) setHotseatReadyToBat(false);
        }, 360);
        return;
      }

      if (pitchPhaseRef.current === 'flight') {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pitchPhase, isUserBatting, isHotseat, pitcher.throws, finalizePitchEvaluation]);

  const triggerUserSwing = useCallback(
    (overrideType?: SwingType) => {
      if (modalBlocked || gameRef.current.isFinished) return;
      if (!isUserBatting || pitchPhaseRef.current !== 'flight' || swungThisPitchRef.current) return;
      const plan = activePlanRef.current;
      if (!plan) return;

      swungThisPitchRef.current = true;
      setBatterSwungVisual(true);
      window.setTimeout(() => setBatterSwungVisual(false), 400);

      const elapsed = performance.now() - flightStartRef.current;
      const idealMs = plan.flightMs * 0.94;
      const timingErrorMs = elapsed - idealMs;

      const chosenSwing = overrideType ?? swingTypeRef.current;
      const curGame = gameRef.current;
      const evalRes = evaluateSwing(
        plan,
        pciRef.current.x,
        pciRef.current.y,
        timingErrorMs,
        chosenSwing,
        getCurrentBatter(curGame),
        getCurrentPitcher(curGame),
        curGame,
      );

      setPitchPhase('resolved');
      setBallPos((b) => ({ ...b, visible: false }));
      finalizePitchEvaluation(evalRes);
      window.setTimeout(() => {
        setPitchPhase('idle');
        if (isHotseat) setHotseatReadyToBat(false);
      }, 360);
    },
    [modalBlocked, isUserBatting, isHotseat, finalizePitchEvaluation],
  );

  useEffect(() => {
    if (meterPhase === 'aim') return;
    let rafId = 0;
    let lastTime = performance.now();
    let val = meterPhase === 'power' ? 0 : lockedPowerRef.current;
    let dir = meterPhase === 'power' ? 1 : -1;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (meterPhaseRef.current === 'power') {
        val += dir * dt * 1.18;
        if (val >= 1) {
          val = 1;
          dir = -1;
        } else if (val <= 0.15 && dir < 0) {
          dir = 1;
        }
        setMeterValue(val);
      } else if (meterPhaseRef.current === 'accuracy') {
        val -= dt * 1.15;
        if (val <= -0.15) {
          flashMeterFeedback('COLGADO', '#f43f5e');
          const plan = createPitchPlan(
            selectedPitchRef.current,
            targetRef.current.x,
            targetRef.current.y,
            getCurrentPitcher(gameRef.current),
            gameRef.current.pitcherStamina?.[fieldingSide] ?? 100,
            0.35,
          );
          launchPitchPlan(plan);
          return;
        }
        setMeterValue(val);
      }

      if (meterPhaseRef.current !== 'aim') {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [meterPhase, fieldingSide, launchPitchPlan, flashMeterFeedback]);

  const advancePitchMeter = useCallback(() => {
    if (modalBlocked || gameRef.current.isFinished) return;
    if (!isUserPitching || pitchPhaseRef.current !== 'idle') return;
    if (isHotseat && hotseatReadyToBat) return;

    const curPhase = meterPhaseRef.current;
    if (curPhase === 'aim') {
      setMeterValue(0);
      setMeterPhase('power');
      return;
    }
    if (curPhase === 'power') {
      setLockedPower(meterValueRef.current);
      setMeterPhase('accuracy');
      return;
    }
    if (curPhase === 'accuracy') {
      const curVal = meterValueRef.current;
      const distFromSweetSpot = Math.abs(curVal - 0.08);
      const ctrl = getCurrentPitcher(gameRef.current).ratings?.control ?? 76;
      const greenHalfWidth = 0.075 + (ctrl - 60) * 0.0014;
      const accuracy = clamp(1 - Math.max(0, distFromSweetSpot - greenHalfWidth * 0.35) / 0.35, 0.25, 1);
      const fb = getMeterFeedbackLabel(accuracy, curVal);
      flashMeterFeedback(fb.label, fb.color);

      const plan = createPitchPlan(
        selectedPitchRef.current,
        targetRef.current.x,
        targetRef.current.y,
        getCurrentPitcher(gameRef.current),
        gameRef.current.pitcherStamina?.[fieldingSide] ?? 100,
        accuracy,
      );
      if (isHotseat) setHotseatReadyToBat(true);
      launchPitchPlan(plan);
    }
  }, [modalBlocked, isUserPitching, isHotseat, hotseatReadyToBat, fieldingSide, launchPitchPlan, flashMeterFeedback]);

  useEffect(() => {
    if (modalBlocked || game.isFinished) return;
    if (!isUserBatting || isUserPitching || pitchPhase !== 'idle') return;

    const delay = aiSpeed === 'fast' ? 520 : 980;
    const timer = window.setTimeout(() => {
      const cur = gameRef.current;
      if (cur.isFinished || pitchPhaseRef.current !== 'idle') return;
      const aiChoice = decideAiPitch(cur, getCurrentPitcher(cur), getCurrentBatter(cur));
      const plan = createPitchPlan(
        aiChoice.pitchType,
        aiChoice.targetX,
        aiChoice.targetY,
        getCurrentPitcher(cur),
        cur.pitcherStamina?.[fieldingSide] ?? 100,
        aiChoice.meterAccuracy,
      );
      launchPitchPlan(plan);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [modalBlocked, game.isFinished, game.balls, game.strikes, game.outs, game.inning, game.half, isUserBatting, isUserPitching, pitchPhase, aiSpeed, fieldingSide, launchPitchPlan]);

  useEffect(() => {
    if (modalBlocked || game.isFinished) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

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
        keysPressedRef.current.add(code);
        return;
      }

      if (code === 'Space') {
        e.preventDefault();
        if (isUserBatting && pitchPhaseRef.current === 'flight') {
          triggerUserSwing();
        } else if (isUserPitching && pitchPhaseRef.current === 'idle') {
          advancePitchMeter();
        }
        return;
      }

      if (isUserBatting && (!isUserPitching || hotseatReadyToBat)) {
        if (code === 'KeyC') {
          setSwingType('contact');
          if (pitchPhaseRef.current === 'flight') triggerUserSwing('contact');
        } else if (code === 'KeyV') {
          setSwingType('power');
          if (pitchPhaseRef.current === 'flight') triggerUserSwing('power');
        } else if (code === 'KeyB') {
          setSwingType('bunt');
          if (pitchPhaseRef.current === 'flight') triggerUserSwing('bunt');
        } else if (code === 'KeyR' && pitchPhaseRef.current === 'idle') {
          const res = applyStolenBaseAttempt(gameRef.current);
          if (res.nextState !== gameRef.current) {
            onUpdateGame(res.nextState);
            showStatus(res.description, 2200);
          }
        }
      }

      if (isUserPitching && pitchPhaseRef.current === 'idle' && meterPhaseRef.current === 'aim') {
        if (code === 'Digit1') setSelectedPitch('4SFB');
        if (code === 'Digit2') setSelectedPitch('SL');
        if (code === 'Digit3') setSelectedPitch('CB');
        if (code === 'Digit4') setSelectedPitch('CH');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [modalBlocked, game.isFinished, isUserBatting, isUserPitching, hotseatReadyToBat, triggerUserSwing, advancePitchMeter, onUpdateGame, showStatus]);

  useEffect(() => {
    if (modalBlocked || game.isFinished) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const keys = keysPressedRef.current;

      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;

      if (mx !== 0 || my !== 0) {
        const speed = 2.45 * dt;
        if (isUserPitching && pitchPhaseRef.current === 'idle' && meterPhaseRef.current === 'aim' && !hotseatReadyToBat) {
          setTarget((prev) => ({
            x: clamp(prev.x + mx * speed, -1.35, 1.35),
            y: clamp(prev.y + my * speed, -1.35, 1.35),
          }));
        } else if (isUserBatting) {
          setPci((prev) => ({
            x: clamp(prev.x + mx * speed, -1.25, 1.25),
            y: clamp(prev.y + my * speed, -1.25, 1.25),
          }));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [modalBlocked, game.isFinished, isUserBatting, isUserPitching, hotseatReadyToBat]);

  const handleGamepadFrame = useCallback(
    (frame: GamepadInputFrame) => {
      if (modalBlocked || gameRef.current.isFinished) return;
      const speed = 0.048;

      if (frame.moveX !== 0 || frame.moveY !== 0) {
        if (isUserPitching && pitchPhaseRef.current === 'idle' && meterPhaseRef.current === 'aim' && !hotseatReadyToBat) {
          setTarget((prev) => ({
            x: clamp(prev.x + frame.moveX * speed, -1.35, 1.35),
            y: clamp(prev.y + frame.moveY * speed, -1.35, 1.35),
          }));
        } else if (isUserBatting) {
          setPci((prev) => ({
            x: clamp(prev.x + frame.moveX * speed, -1.25, 1.25),
            y: clamp(prev.y + frame.moveY * speed, -1.25, 1.25),
          }));
        }
      }

      if (frame.justPressed.has(0)) {
        if (isUserBatting && pitchPhaseRef.current === 'flight') {
          triggerUserSwing('normal');
        } else if (isUserPitching && pitchPhaseRef.current === 'idle') {
          advancePitchMeter();
        }
      }
      if (isUserBatting && pitchPhaseRef.current === 'flight') {
        if (frame.justPressed.has(1)) triggerUserSwing('contact');
        if (frame.justPressed.has(2)) triggerUserSwing('power');
        if (frame.justPressed.has(3)) triggerUserSwing('bunt');
      } else if (isUserPitching && pitchPhaseRef.current === 'idle' && meterPhaseRef.current === 'aim') {
        if (frame.justPressed.has(1)) setSelectedPitch('SL');
        if (frame.justPressed.has(2)) setSelectedPitch('CB');
        if (frame.justPressed.has(3)) setSelectedPitch('CH');
        if (frame.justPressed.has(4)) setSelectedPitch('4SFB');
      }
      if (isUserBatting && pitchPhaseRef.current === 'idle' && frame.justPressed.has(4)) {
        const res = applyStolenBaseAttempt(gameRef.current);
        if (res.nextState !== gameRef.current) {
          onUpdateGame(res.nextState);
          showStatus(res.description, 2200);
        }
      }
    },
    [modalBlocked, isUserBatting, isUserPitching, hotseatReadyToBat, triggerUserSwing, advancePitchMeter, onUpdateGame, showStatus],
  );

  const { connected: gamepadConnected } = useGamepad(
    !modalBlocked && !game.isFinished,
    handleGamepadFrame,
  );

  const updateAimFromPointer = useCallback(
    (svg: SVGSVGElement, clientX: number, clientY: number, pointerType: string) => {
      const pt = clientToSvgPoint(svg, clientX, clientY);
      const yOffset = pointerType === 'touch' ? -24 : 0;
      const nx = clamp((pt.x - ZONE_CX) / ZONE_HALF_W, -1.35, 1.35);
      const ny = clamp((pt.y + yOffset - ZONE_CY) / ZONE_HALF_H, -1.35, 1.35);

      if (
        isUserPitching &&
        pitchPhaseRef.current === 'idle' &&
        meterPhaseRef.current === 'aim' &&
        !hotseatReadyToBat
      ) {
        setTarget({ x: nx, y: ny });
      } else if (isUserBatting) {
        setPci({ x: clamp(nx, -1.25, 1.25), y: clamp(ny, -1.25, 1.25) });
      }
    },
    [isUserPitching, isUserBatting, hotseatReadyToBat],
  );

  const handleZonePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (modalBlocked || game.isFinished) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
    draggedRef.current = false;

    if (e.pointerType === 'touch') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si el navegador no soporta captura en este puntero
      }
      updateAimFromPointer(e.currentTarget, e.clientX, e.clientY, e.pointerType);
    }
  };

  const handleZonePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (modalBlocked || game.isFinished) return;
    if (e.pointerType === 'touch' && pointerDownRef.current) {
      if (hasSignificantDrag(pointerDownRef.current, e.clientX, e.clientY, 10)) {
        draggedRef.current = true;
      }
    }
    updateAimFromPointer(e.currentTarget, e.clientX, e.clientY, e.pointerType);
  };

  const handleZonePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (
      pointerDownRef.current &&
      hasSignificantDrag(pointerDownRef.current, e.clientX, e.clientY, 10)
    ) {
      draggedRef.current = true;
    }
    pointerDownRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Sin captura activa
    }
  };

  const handleZoneClick = () => {
    if (modalBlocked || game.isFinished) return;
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    if (isUserBatting && pitchPhase === 'flight') {
      triggerUserSwing();
    } else if (isUserPitching && pitchPhase === 'idle') {
      advancePitchMeter();
    }
  };

  const canSteal =
    isUserBatting &&
    pitchPhase === 'idle' &&
    !game.isFinished &&
    ((game.bases.first !== null && !game.bases.second) ||
      (game.bases.second !== null && !game.bases.third));

  const pciRadius = getPciRadius(batter, swingType);
  const pciRx = pciRadius * ZONE_HALF_W;
  const pciRy = pciRadius * ZONE_HALF_H * 0.82;
  const pciPxX = ZONE_CX + pci.x * ZONE_HALF_W;
  const pciPxY = ZONE_CY + pci.y * ZONE_HALF_H;

  const targetPxX = ZONE_CX + target.x * ZONE_HALF_W;
  const targetPxY = ZONE_CY + target.y * ZONE_HALF_H;
  const pitchSpec = PITCH_SPECS[selectedPitch];
  const handSign = pitcher.throws === 'L' ? -1 : 1;

  const batterStandsLeft = batter.bats === 'L' || (batter.bats === 'S' && pitcher.throws === 'R');
  const batterPhase = batterSwungVisual
    ? 'swing'
    : pitchPhase === 'windup' || pitchPhase === 'flight'
      ? 'load'
      : 'idle';

  const lastFb = game.lastPitchFeedback;
  const winnerTeam = game.winnerSide
    ? getTeamById(game.winnerSide === 'away' ? game.away.teamId : game.home.teamId)
    : null;

  const meterX = batterStandsLeft ? 404 : 596;
  const meterY = 414;

  const renderCrossPadButton = (
    pt: PitchType,
    hint: string,
    extraClass = '',
    compactTouch = false,
  ) => {
    const sp = PITCH_SPECS[pt];
    const active = selectedPitch === pt;
    return (
      <button
        key={pt}
        type="button"
        disabled={meterPhase !== 'aim' || pitchPhase !== 'idle'}
        onClick={() => setSelectedPitch(pt)}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1 text-center transition disabled:opacity-60 ${
          compactTouch ? 'min-h-[44px]' : ''
        } ${
          active
            ? 'border-amber-300 bg-amber-400/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.28)]'
            : 'border-slate-700/90 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
        } ${extraClass}`}
      >
        <div className="flex items-center gap-1 text-[10px] font-extrabold">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: sp.color }}
          />
          <span style={{ color: active ? '#ffffff' : sp.color }}>{sp.shortName}</span>
        </div>
        <div className="font-mono-stats text-[9px] text-slate-400">
          {compactTouch ? `${sp.baseMph} MPH` : `${hint} • ${sp.baseMph}`}
        </div>
      </button>
    );
  };

  const svgViewBox = isPortrait ? '150 -100 700 740' : '0 0 1000 560';
  const showShortHints = isPortrait || isTouchCoarse;

  const scorebugInner = (
    <div
      className={`pointer-events-auto flex items-center justify-between gap-2 ${
        isPortrait
          ? 'w-full flex-nowrap overflow-x-auto px-0.5'
          : 'flex-wrap rounded-xl border border-amber-400/40 bg-[#06101ecc] px-3 py-1.5 shadow-2xl backdrop-blur-md'
      }`}
    >
      <div className="flex shrink-0 items-center gap-1.5">
        <TeamBadge team={awayTeam} size="xs" />
        <span className="font-display text-sm text-white sm:text-base">{awayTeam.shortName}</span>
        <span className="font-display text-lg text-amber-300 sm:text-xl">{game.away.runs}</span>
      </div>
      <span className="h-4 w-px shrink-0 bg-slate-700" />
      <div className="flex shrink-0 items-center gap-1.5">
        <TeamBadge team={homeTeam} size="xs" />
        <span className="font-display text-sm text-white sm:text-base">{homeTeam.shortName}</span>
        <span className="font-display text-lg text-amber-300 sm:text-xl">{game.home.runs}</span>
      </div>
      <span className="h-4 w-px shrink-0 bg-slate-700" />
      <span className="font-mono-stats shrink-0 text-xs font-extrabold text-emerald-400">
        {game.half === 'top' ? '▲' : '▼'} {game.inning}ª
      </span>
      {/* Conteo B-S-O visual con puntos */}
      <div className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-950/75 px-2 py-0.5 text-[10px] font-extrabold">
        <span className="font-mono-stats text-slate-300">
          {game.balls}-{game.strikes}
        </span>
        <span className="flex items-center gap-0.5" title={`${game.outs} Out(s)`}>
          {[0, 1].map((idx) => (
            <span
              key={idx}
              className={`h-2 w-2 rounded-full border ${
                idx < game.outs
                  ? 'border-rose-300 bg-rose-500'
                  : 'border-slate-600 bg-slate-800'
              }`}
            />
          ))}
        </span>
      </div>
      {/* Mini diamante de bases */}
      <svg viewBox="0 0 36 36" className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" aria-label="Corredores en base">
        <polygon
          points="18,4 24,10 18,16 12,10"
          fill={game.bases.second ? '#fbbf24' : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1.5"
        />
        <polygon
          points="28,14 34,20 28,26 22,20"
          fill={game.bases.first ? '#fbbf24' : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1.5"
        />
        <polygon
          points="8,14 14,20 8,26 2,20"
          fill={game.bases.third ? '#fbbf24' : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1.5"
        />
      </svg>
      {lastFb && (
        <span className="font-mono-stats shrink-0 rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
          {lastFb.mph} MPH
        </span>
      )}
      {gamepadConnected && !isPortrait && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
          <Gamepad2 className="h-3 w-3" /> Mando
        </span>
      )}
    </div>
  );

  const pitchTrackerCard = (
    <div
      className={`rounded-xl border border-slate-700/75 bg-[#06101ecc] shadow-2xl backdrop-blur-md ${
        isPortrait ? 'p-1.5' : 'p-2.5'
      }`}
    >
      {!isPortrait && (
        <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
          <span>Pitch Tracker</span>
          {lastFb && <span className="text-amber-300">{lastFb.mph} MPH</span>}
        </div>
      )}
      {lastFb ? (
        <div className="flex items-center gap-2">
          <svg
            viewBox="-42 -42 84 84"
            className={`shrink-0 rounded-lg border border-slate-700 bg-slate-950 ${
              isPortrait ? 'h-10 w-10' : 'h-14 w-14'
            }`}
          >
            <rect x="-26" y="-30" width="52" height="60" fill="none" stroke="#64748b" strokeWidth="1.2" />
            {lastFb.pciX !== null && lastFb.pciY !== null && (
              <circle
                cx={lastFb.pciX * 26}
                cy={lastFb.pciY * 30}
                r="8"
                fill="rgba(251, 191, 36, 0.25)"
                stroke="#fbbf24"
                strokeWidth="1.2"
              />
            )}
            <circle
              cx={clamp(lastFb.finalX * 26, -38, 38)}
              cy={clamp(lastFb.finalY * 30, -38, 38)}
              r="4.2"
              fill={lastFb.isStrike ? '#ef4444' : '#38bdf8'}
              stroke="#ffffff"
              strokeWidth="1"
            />
          </svg>
          <div className="min-w-0 flex-1 text-[10px] sm:text-[11px]">
            <div className="truncate font-bold text-white">{lastFb.resultLabel}</div>
            <div className="truncate text-amber-300">
              {lastFb.timingLabel} • {lastFb.contactQuality}
            </div>
            {lastFb.exitVelo && (
              <div className="font-mono-stats truncate text-[10px] text-emerald-300">
                {lastFb.exitVelo} MPH • {lastFb.launchAngle}°
                {lastFb.distanceFt ? ` • ${lastFb.distanceFt} ft` : ''}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-slate-300">
          {isUserPitching
            ? isPortrait
              ? 'Desliza en la zona para apuntar'
              : 'Elige pitcheo, apunta y clava el medidor.'
            : isPortrait
              ? 'Desliza para mover el PCI'
              : 'Mueve el PCI (Ratón/WASD/Stick) y haz swing.'}
        </div>
      )}
    </div>
  );

  const tacticalContent = game.isFinished ? (
    <div className="flex flex-col items-center py-1 text-center">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-amber-300 sm:h-7 sm:w-7" />
        <div className="text-[10px] font-bold tracking-widest text-amber-300 uppercase">
          {game.isWalkOff ? '¡Victoria Walk-Off!' : 'Partido Finalizado'}
        </div>
      </div>
      <div className="font-display mt-0.5 text-xl text-white sm:text-2xl">
        Gana {winnerTeam?.name}
      </div>
      <div className="font-mono-stats text-xs text-slate-300">
        Final: {game.away.runs} – {game.home.runs}
      </div>
      <div className="mt-2.5 flex w-full gap-2">
        <button
          type="button"
          onClick={onOpenBoxScore}
          className="min-h-[42px] flex-1 cursor-pointer rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
        >
          Box Score
        </button>
        {!isSeasonGame && onRematch && (
          <button
            type="button"
            onClick={onRematch}
            className="min-h-[42px] flex-1 cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            Revancha
          </button>
        )}
        <button
          type="button"
          onClick={onBackToMenu}
          className="min-h-[42px] flex-1 cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
        >
          {isSeasonGame ? 'Temporada' : 'Inicio'}
        </button>
      </div>
    </div>
  ) : isUserPitching && (!isUserBatting || !hotseatReadyToBat) ? (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
            Pitcher • {fieldingTeam.shortName}
          </div>
          <div className="truncate text-xs font-bold text-white">
            #{pitcher.number} {pitcher.name}{' '}
            <span className="font-mono-stats text-[10px] text-slate-400">({pitchesThrown})</span>
          </div>
        </div>
        {isPortrait ? (
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1.5 text-[10px]">
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:w-20">
                <div
                  className={`h-full transition-all ${
                    stamina > 60 ? 'bg-emerald-400' : stamina > 35 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${stamina}%` }}
                />
              </div>
              <span className="font-mono-stats font-bold text-slate-200">{stamina}%</span>
            </div>
            <button
              type="button"
              onClick={onOpenBullpen}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
            >
              <Shield className="h-3 w-3" /> Bullpen
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenBullpen}
            className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
          >
            <Shield className="h-3 w-3" /> Bullpen
          </button>
        )}
      </div>

      {!isPortrait && (
        <div className="mb-2 flex items-center gap-2 text-[10px]">
          <span className="font-bold text-slate-400">ENERGÍA</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${
                stamina > 60 ? 'bg-emerald-400' : stamina > 35 ? 'bg-amber-400' : 'bg-rose-500'
              }`}
              style={{ width: `${stamina}%` }}
            />
          </div>
          <span className="font-mono-stats font-bold text-slate-200">{stamina}%</span>
        </div>
      )}

      {isPortrait ? (
        <div className="mb-2 grid grid-cols-4 gap-1.5">
          {renderCrossPadButton('4SFB', '1 / LB', '', true)}
          {renderCrossPadButton('SL', '2 / B', '', true)}
          {renderCrossPadButton('CB', '3 / X', '', true)}
          {renderCrossPadButton('CH', '4 / Y', '', true)}
        </div>
      ) : (
        <div className="mb-2 grid grid-cols-3 grid-rows-3 gap-1">
          <div />
          {renderCrossPadButton('4SFB', '1 / LB')}
          <div />
          {renderCrossPadButton('CH', '4 / Y')}
          <div className="flex items-center justify-center rounded-lg border border-slate-800 bg-slate-950/75 text-[9px] font-extrabold text-slate-400 uppercase">
            {pitchSpec.shortName}
          </div>
          {renderCrossPadButton('SL', '2 / B')}
          <div />
          {renderCrossPadButton('CB', '3 / X')}
          <div />
        </div>
      )}

      <button
        type="button"
        disabled={pitchPhase !== 'idle'}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button === 0) {
            e.preventDefault();
            advancePitchMeter();
          }
        }}
        onClick={(e) => {
          if (e.detail === 0) advancePitchMeter();
        }}
        className={`flex w-full cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-sky-400 font-extrabold text-slate-950 shadow-lg transition hover:bg-sky-300 active:scale-[0.98] disabled:opacity-50 ${
          isPortrait ? 'min-h-[48px] py-2.5 text-sm' : 'py-2 text-xs'
        }`}
      >
        <Crosshair className="h-4 w-4" />
        {pitchPhase !== 'idle'
          ? 'Lanzamiento en curso...'
          : meterPhase === 'aim'
            ? showShortHints
              ? 'Iniciar Medidor'
              : 'Iniciar Medidor (Espacio / A)'
            : meterPhase === 'power'
              ? showShortHints
                ? 'Fijar Potencia'
                : 'Fijar Potencia (Espacio / A)'
              : showShortHints
                ? '¡Clavar Precisión!'
                : '¡Clavar Precisión! (Espacio / A)'}
      </button>
    </div>
  ) : (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
            Al Bat • {battingTeam.shortName}
          </div>
          <div className="truncate text-xs font-bold text-white">
            #{batter.number} {batter.name}{' '}
            <span className="text-[10px] font-normal text-slate-400">
              ({batter.position} • {batter.bats})
            </span>
          </div>
        </div>
        {isPortrait && (
          <div className="font-mono-stats hidden shrink-0 items-center gap-2 rounded-lg bg-slate-950/75 px-2 py-1 text-[10px] text-slate-300 min-[390px]:flex">
            <span>CON {batter.ratings?.contact ?? 75}</span>
            <span>POD {batter.ratings?.power ?? 74}</span>
          </div>
        )}
        {canSteal && (
          <button
            type="button"
            onClick={() => {
              const res = applyStolenBaseAttempt(game);
              if (res.nextState !== game) {
                onUpdateGame(res.nextState);
                showStatus(res.description, 2200);
              }
            }}
            className="shrink-0 cursor-pointer rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300 hover:bg-emerald-500/30"
          >
            {showShortHints ? 'Robar Base' : 'Robar (R/LB)'}
          </button>
        )}
      </div>

      {!isPortrait && (
        <div className="font-mono-stats mb-2 flex justify-between rounded-lg bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-300">
          <span>CON {batter.ratings?.contact ?? 75}</span>
          <span>POD {batter.ratings?.power ?? 74}</span>
          <span>VIS {batter.ratings?.vision ?? 75}</span>
          <span>VEL {batter.ratings?.speed ?? 72}</span>
        </div>
      )}

      <div className={`mb-2 grid grid-cols-4 ${isPortrait ? 'gap-1.5' : 'gap-1'}`}>
        {(
          [
            { id: 'normal', label: 'Normal', key: 'Esp/A', icon: Zap },
            { id: 'contact', label: 'Contacto', key: 'C / B', icon: Sparkles },
            { id: 'power', label: 'Poder', key: 'V / X', icon: Flame },
            { id: 'bunt', label: 'Toque', key: 'B / Y', icon: Shield },
          ] as const
        ).map(({ id, label, key, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSwingType(id)}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border px-1 py-1 text-center transition ${
              isPortrait ? 'min-h-[42px]' : ''
            } ${
              swingType === id
                ? 'border-amber-400 bg-amber-400/20 text-white'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Icon className="mb-0.5 h-3 w-3 text-amber-300" />
            <div className="text-[10px] font-bold">{label}</div>
            {!showShortHints && <div className="text-[9px] text-slate-400">{key}</div>}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={pitchPhase !== 'flight'}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button === 0) {
            e.preventDefault();
            triggerUserSwing();
          }
        }}
        onClick={(e) => {
          if (e.detail === 0) triggerUserSwing();
        }}
        className={`flex w-full cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-amber-400 font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-[0.98] disabled:cursor-default disabled:bg-slate-800 disabled:text-slate-400 ${
          isPortrait ? 'min-h-[52px] py-3 text-sm' : 'py-2 text-xs'
        }`}
      >
        {pitchPhase === 'flight'
          ? showShortHints
            ? '¡HACER SWING!'
            : '¡HACER SWING! (Clic / Espacio / A)'
          : 'Esperando lanzamiento del pitcher...'}
      </button>
    </div>
  );

  const stageSvg = (
    <svg
      viewBox={svgViewBox}
      preserveAspectRatio="xMidYMid slice"
      onPointerDown={handleZonePointerDown}
      onPointerMove={handleZonePointerMove}
      onPointerUp={handleZonePointerUpOrCancel}
      onPointerCancel={handleZonePointerUpOrCancel}
      onClick={handleZoneClick}
      className={`block w-full touch-none cursor-crosshair select-none ${
        isPortrait
          ? 'h-full'
          : isCompactLandscape
            ? 'h-[calc(100dvh-48px)]'
            : 'h-[calc(100dvh-56px)]'
      }`}
    >
        <defs>
          <linearGradient id="portraitSkyExt" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#040a16" />
            <stop offset="100%" stopColor="#071428" />
          </linearGradient>
          <linearGradient id="portraitDirtExt" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#7c4121" />
            <stop offset="100%" stopColor="#4a2511" />
          </linearGradient>
          <radialGradient id="animeVignette" cx="50%" cy="55%" r="72%">
            <stop offset="65%" stopColor="rgba(4,9,20,0)" />
            <stop offset="100%" stopColor="rgba(4,9,20,0.48)" />
          </radialGradient>
          <linearGradient id="meterGrad" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="60%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
          <radialGradient id="ball3d" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#94a3b8" />
          </radialGradient>
        </defs>

        {/* Extensiones continuas superior/inferior para encuadre portrait sin bordes duros */}
        <rect x="0" y="-180" width="1000" height="220" fill="url(#portraitSkyExt)" />
        <rect x="0" y="545" width="1000" height="200" fill="url(#portraitDirtExt)" />

        {/* Ilustración de estadio nocturno anime generada a medida */}
        <image
          href="/art/anime-stadium-plate.png"
          x="0"
          y="0"
          width="1000"
          height="560"
          preserveAspectRatio="xMidYMid slice"
        />
        <rect x="0" y="-180" width="1000" height="920" fill="url(#animeVignette)" />

        {/* Letrero del estadio integrado en el batter's eye */}
        <g style={{ pointerEvents: 'none' }}>
          <rect
            x="335"
            y="222"
            width="330"
            height="18"
            rx="4"
            fill="rgba(6, 16, 30, 0.55)"
          />
          <text
            x="500"
            y="235"
            textAnchor="middle"
            fill="rgba(253, 230, 138, 0.92)"
            fontSize="11.5"
            fontWeight="800"
            letterSpacing="3"
            fontFamily="Bebas Neue, sans-serif"
          >
            {homeTeam.stadium.toUpperCase()} • LIGA DEL PACÍFICO
          </text>
        </g>

        {/* PITCHER ANIME SOBRE LA LOMITA */}
        <AnimeShowPitcher
          team={fieldingTeam}
          throws={pitcher.throws}
          phase={pitchPhase}
          moundX={MOUND_X}
          moundY={MOUND_Y}
        />

        {/* ZONA DE STRIKE 3×3 TRANSLÚCIDA ESTILO MLB THE SHOW */}
        <g style={{ pointerEvents: 'none' }}>
          <rect
            x={ZONE_CX - ZONE_HALF_W}
            y={ZONE_CY - ZONE_HALF_H}
            width={ZONE_HALF_W * 2}
            height={ZONE_HALF_H * 2}
            fill="rgba(8, 19, 34, 0.14)"
            stroke="rgba(248, 250, 252, 0.56)"
            strokeWidth="1.6"
            rx="3"
          />
          <line
            x1={ZONE_CX - ZONE_HALF_W / 3}
            y1={ZONE_CY - ZONE_HALF_H}
            x2={ZONE_CX - ZONE_HALF_W / 3}
            y2={ZONE_CY + ZONE_HALF_H}
            stroke="rgba(248,250,252,0.18)"
            strokeWidth="1"
          />
          <line
            x1={ZONE_CX + ZONE_HALF_W / 3}
            y1={ZONE_CY - ZONE_HALF_H}
            x2={ZONE_CX + ZONE_HALF_W / 3}
            y2={ZONE_CY + ZONE_HALF_H}
            stroke="rgba(248,250,252,0.18)"
            strokeWidth="1"
          />
          <line
            x1={ZONE_CX - ZONE_HALF_W}
            y1={ZONE_CY - ZONE_HALF_H / 3}
            x2={ZONE_CX + ZONE_HALF_W}
            y2={ZONE_CY - ZONE_HALF_H / 3}
            stroke="rgba(248,250,252,0.18)"
            strokeWidth="1"
          />
          <line
            x1={ZONE_CX - ZONE_HALF_W}
            y1={ZONE_CY + ZONE_HALF_H / 3}
            x2={ZONE_CX + ZONE_HALF_W}
            y2={ZONE_CY + ZONE_HALF_H / 3}
            stroke="rgba(248,250,252,0.18)"
            strokeWidth="1"
          />
        </g>

        {/* MIRA DE PITCHEO + TRAYECTORIA DE QUIEBRE */}
        {isUserPitching && pitchPhase === 'idle' && !hotseatReadyToBat && !game.isFinished && (
          <g style={{ pointerEvents: 'none' }}>
            <circle
              cx={targetPxX}
              cy={targetPxY}
              r="12"
              fill="rgba(56, 189, 248, 0.16)"
              stroke={pitchSpec.color}
              strokeWidth="2.2"
              strokeDasharray="4 3"
            />
            <line
              x1={targetPxX}
              y1={targetPxY}
              x2={targetPxX + pitchSpec.breakX * handSign * 38}
              y2={targetPxY + pitchSpec.breakY * 38}
              stroke={pitchSpec.color}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle
              cx={targetPxX + pitchSpec.breakX * handSign * 38}
              cy={targetPxY + pitchSpec.breakY * 38}
              r="4"
              fill={pitchSpec.color}
            />
          </g>
        )}

        {/* PCI DEL BATEADOR ESTILO MLB THE SHOW */}
        {isUserBatting &&
          (!isUserPitching || hotseatReadyToBat || pitchPhase === 'flight') &&
          !game.isFinished && (
            <g style={{ pointerEvents: 'none' }}>
              <ellipse
                cx={pciPxX}
                cy={pciPxY}
                rx={pciRx}
                ry={pciRy}
                fill={
                  swingType === 'power'
                    ? 'rgba(244, 63, 94, 0.12)'
                    : swingType === 'contact'
                      ? 'rgba(56, 189, 248, 0.12)'
                      : 'rgba(251, 191, 36, 0.13)'
                }
                stroke={
                  swingType === 'power'
                    ? '#fb7185'
                    : swingType === 'contact'
                      ? '#38bdf8'
                      : '#fbbf24'
                }
                strokeWidth="2.2"
              />
              <ellipse
                cx={pciPxX}
                cy={pciPxY}
                rx={pciRx * 0.45}
                ry={pciRy * 0.45}
                fill="none"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />
              <circle cx={pciPxX} cy={pciPxY - 6} r="2.2" fill="#fef08a" />
              <circle cx={pciPxX} cy={pciPxY} r="2.8" fill="#ffffff" />
              <circle cx={pciPxX} cy={pciPxY + 6} r="2.2" fill="#fef08a" />
            </g>
          )}

        {/* PELOTA EN VUELO 2.5D CON SOMBRA, ESTELA Y COSTURAS GIRATORIAS */}
        {ballPos.visible && (
          <g style={{ pointerEvents: 'none' }}>
            {/* Sombra sobre el pasto / arcilla */}
            <ellipse
              cx={ballPos.shadowX}
              cy={ballPos.shadowY}
              rx={5.5 * ballPos.scale}
              ry={2.2 * ballPos.scale}
              fill="rgba(4, 10, 20, 0.42)"
            />
            {/* Estela en rectas rápidas */}
            {ballPos.isFastball && (
              <line
                x1={ballPos.x - (ballPos.x - ballPos.releaseX) * 0.16}
                y1={ballPos.y - (ballPos.y - ballPos.releaseY) * 0.16}
                x2={ballPos.x}
                y2={ballPos.y}
                stroke="rgba(255, 255, 255, 0.45)"
                strokeWidth={Math.max(1.5, 4 * ballPos.scale)}
                strokeLinecap="round"
              />
            )}
            {/* Anillo de timing para bateador humano */}
            {isUserBatting && (
              <circle
                cx={ballPos.x}
                cy={ballPos.y}
                r={ballPos.ringRadius}
                fill="none"
                stroke={ballPos.ringRadius <= 12 ? '#4ade80' : '#fef08a'}
                strokeWidth="1.8"
                opacity="0.85"
              />
            )}
            {/* Esfera de béisbol 3D + costuras giratorias */}
            <g transform={`translate(${ballPos.x}, ${ballPos.y}) scale(${ballPos.scale})`}>
              <circle cx="0" cy="0" r="8.5" fill="url(#ball3d)" stroke="#0f172a" strokeWidth="1" />
              <g className="animate-ball-spin">
                <path
                  d="M -5.5 -4 Q -1.5 0 -5.5 4"
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                <path
                  d="M 5.5 -4 Q 1.5 0 5.5 4"
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>
        )}

        {/* BATEADOR ANIME EN CAJA DE BATEO */}
        {!game.isFinished && (
          <AnimeShowBatter
            team={battingTeam}
            playerNumber={batter.number}
            standsLeft={batterStandsLeft}
            phase={batterPhase}
            swingType={swingType}
          />
        )}

        {/* RECEPTOR TRANSLÚCIDO DETRÁS DEL PLATO */}
        {!game.isFinished && (
          <AnimeShowCatcher
            team={fieldingTeam}
            targetPxX={ballPos.visible ? ballPos.x : targetPxX}
            targetPxY={ballPos.visible ? ballPos.y : targetPxY}
            receiving={pitchPhase === 'resolved'}
          />
        )}

        {/* LÍNEAS CINÉTICAS ANIME EN SWING / RECTA */}
        {(pitchPhase === 'flight' || batterSwungVisual) && (
          <g opacity="0.28" stroke="#fde047" strokeWidth="2" strokeLinecap="round" style={{ pointerEvents: 'none' }}>
            <line x1="25" y1="120" x2="120" y2="175" />
            <line x1="15" y1="210" x2="100" y2="238" />
            <line x1="975" y1="120" x2="880" y2="175" />
            <line x1="985" y1="210" x2="900" y2="238" />
          </g>
        )}

        {/* ESTALLIDO CINÉTICO AL HACER CONTACTO */}
        {impactBurstVisible && (
          <g transform={`translate(${pciPxX}, ${pciPxY})`} style={{ pointerEvents: 'none' }}>
            <polygon
              points="0,-42 10,-12 40,-20 16,2 38,26 6,16 -4,44 -14,14 -42,18 -16,-4 -34,-28 -8,-14"
              fill="#fde047"
              stroke="#f97316"
              strokeWidth="2.5"
              className="animate-anime-impact"
            />
          </g>
        )}

        {/* MEDIDOR CURVO DE PITCHEO COMPACTO Y PROPORCIONAL */}
        {isUserPitching && pitchPhase === 'idle' && !hotseatReadyToBat && !game.isFinished && (
          <g transform={`translate(${meterX}, ${meterY})`} style={{ pointerEvents: 'none' }}>
            <g transform={batterStandsLeft ? 'scale(-1, 1)' : undefined}>
              <path
                d="M 0 58 A 70 70 0 0 0 0 -58"
                fill="none"
                stroke="rgba(7, 11, 20, 0.85)"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 0 58 A 70 70 0 0 0 0 -58"
                fill="none"
                stroke="url(#meterGrad)"
                strokeWidth="4.8"
                strokeLinecap="round"
                opacity="0.9"
              />
              {/* Franja verde de precisión */}
              <path
                d="M 0 58 A 70 70 0 0 0 16 42"
                fill="none"
                stroke="#4ade80"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              {meterPhase !== 'aim' && (
                (() => {
                  const clamped = clamp(meterValue, 0, 1);
                  const angle = Math.PI / 2 - clamped * Math.PI;
                  const nx = Math.cos(angle) * 34;
                  const ny = Math.sin(angle) * 58;
                  return (
                    <circle
                      cx={nx}
                      cy={ny}
                      r="5.5"
                      fill={clamped <= 0.18 && meterPhase === 'accuracy' ? '#4ade80' : '#ffffff'}
                      stroke="#070b14"
                      strokeWidth="1.8"
                    />
                  );
                })()
              )}
            </g>
            <text
              x={batterStandsLeft ? -12 : 12}
              y="76"
              fill="#f8fafc"
              fontSize="9.5"
              fontWeight="800"
              textAnchor="middle"
              letterSpacing="0.8"
            >
              {meterPhase === 'aim'
                ? 'MEDIDOR'
                : meterPhase === 'power'
                  ? 'POTENCIA'
                  : 'PRECISIÓN'}
            </text>
          </g>
        )}

        {/* FEEDBACK FLOTANTE DEL MEDIDOR AL SOLTAR */}
        {meterReleaseFeedback && (
          <text
            x={meterX + (batterStandsLeft ? -12 : 12)}
            y={meterY - 74}
            fill={meterReleaseFeedback.color}
            fontSize="13"
            fontWeight="900"
            fontFamily="Bebas Neue, sans-serif"
            letterSpacing="1.4"
            textAnchor="middle"
            stroke="#070b14"
            strokeWidth="0.8"
            style={{ pointerEvents: 'none' }}
          >
            {meterReleaseFeedback.label}
          </text>
        )}
      </svg>
  );

  if (isPortrait) {
    return (
      <div className="relative flex h-[calc(100dvh-48px)] w-full flex-col overflow-hidden bg-[#040914]">
        {/* Scorebug Broadcast Superior Fijo */}
        <div className="shrink-0 border-b border-slate-800/90 bg-[#06101ef2] px-2.5 py-1.5 backdrop-blur-md">
          {scorebugInner}
        </div>

        {/* Escenario 2.5D Central con Encuadre Portrait */}
        <div className="relative min-h-0 w-full flex-1 overflow-hidden">
          {stageSvg}

          {/* Pitch Tracker Compacto Flotante */}
          <div className="pointer-events-none absolute top-2 left-2 z-20 max-w-[66%]">
            <div className="pointer-events-auto">{pitchTrackerCard}</div>
          </div>

          {/* Callout de Bola / Strike */}
          {statusCallout && (
            <div className="pointer-events-none absolute top-2 right-2 z-20 rounded-full border border-amber-300/70 bg-slate-950/92 px-3 py-0.5 shadow-xl">
              <span className="font-display text-sm tracking-wider text-amber-300">
                {statusCallout}
              </span>
            </div>
          )}
        </div>

        {/* Deck Táctil Ergonómico Inferior para Pulgares */}
        <div className="pb-safe shrink-0 border-t border-amber-400/30 bg-[#06101ef5] px-3 pt-2 backdrop-blur-md">
          {tacticalContent}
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
      {/* ESCENARIO ANIME 2.5D DETRÁS DEL PLATO (ESTILO MLB THE SHOW) */}
      {stageSvg}

      {/* SCOREBUG BROADCAST COMPACTO (ESQUINA SUPERIOR IZQUIERDA EN ESCRITORIO/LANDSCAPE) */}
      <div className="pointer-events-none absolute top-2 left-2 z-20 lg:top-3 lg:left-3">
        {scorebugInner}
      </div>

      {/* CALLOUT DE BOLA / STRIKE */}
      {statusCallout && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-300/70 bg-slate-950/90 px-4 py-0.5 shadow-xl">
          <span className="font-display text-base tracking-wider text-amber-300">
            {statusCallout}
          </span>
        </div>
      )}

      {/* PITCH-TRACKER COMPACTO (ARRIBA-IZQUIERDA BAJO SCOREBUG, DEJA LIBRE TODO EL DIAMANTE) */}
      <div className="pointer-events-none absolute top-14 left-2 z-20 w-48 lg:left-3 lg:w-56">
        <div className="pointer-events-auto">{pitchTrackerCard}</div>
      </div>

      {/* PANEL TÁCTICO COMPACTO (ARRIBA-DERECHA EN EL CIELO NOCTURNO: CERO SOLAPAMIENTO CON BATEADORES NI MEDIDOR) */}
      <div className="absolute top-2 right-2 z-20 w-[250px] lg:top-3 lg:right-3 lg:w-[295px]">
        <div className="rounded-xl border border-amber-400/35 bg-[#06101ed4] p-2.5 shadow-2xl backdrop-blur-md lg:p-3">
          {tacticalContent}
        </div>
      </div>
    </div>
  );
}
