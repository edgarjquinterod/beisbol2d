import { describe, expect, it } from 'vitest';
import { getTeamById } from '../../data/leagueTeams';
import {
  applyPitchBall,
  applyPitchInPlay,
  applyPitchStrike,
  applyStolenBaseAttempt,
  changePitcher,
  createGame,
} from '../gameEngine';
import { createPitchPlan, evaluateSwing, evaluateTakePitch } from '../showEngine';

describe('Motor MLB The Show (Conteo B-S, Física PCI, Robo y Bullpen)', () => {
  const away = getTeamById('tac');
  const home = getTeamById('cac');

  it('maneja conteo B-S-O: 4 bolas = BB, foul con 2 strikes no poncha, 3er strike = SO', () => {
    let g = createGame(away, home, {
      totalInnings: 9,
      mode: 'ai',
      gameplayStyle: 'show',
      userSide: 'home',
    });

    const plan = createPitchPlan('4SFB', 0, 0, home.pitchers[0], 100, 1, () => 0.5);
    const ballFb = { ...evaluateTakePitch(plan).feedback, isStrike: false };
    const strikeFb = { ...evaluateTakePitch(plan).feedback, isStrike: true };

    // 3 bolas
    for (let i = 0; i < 3; i++) {
      g = applyPitchBall(g, ballFb).nextState;
    }
    expect(g.balls).toBe(3);
    expect(g.bases.first).toBeNull();

    // 4ta bola -> Base por Bolas y reinicia conteo
    const walkRes = applyPitchBall(g, ballFb);
    g = walkRes.nextState;
    expect(walkRes.playEvent?.effectiveCode).toBe('BB');
    expect(g.balls).toBe(0);
    expect(g.strikes).toBe(0);
    expect(g.bases.first?.playerId).toBe(away.lineup[0].id);

    // 2 strikes + foul con 2 strikes mantiene 2 strikes
    g = applyPitchStrike(g, strikeFb, false).nextState;
    g = applyPitchStrike(g, strikeFb, false).nextState;
    expect(g.strikes).toBe(2);
    g = applyPitchStrike(g, strikeFb, true).nextState;
    expect(g.strikes).toBe(2);
    expect(g.outs).toBe(0);

    // 3er strike sin foul -> Ponche (1 out) y reinicia conteo
    const soRes = applyPitchStrike(g, strikeFb, false);
    g = soRes.nextState;
    expect(soRes.playEvent?.effectiveCode).toBe('SO');
    expect(g.outs).toBe(1);
    expect(g.strikes).toBe(0);
  });

  it('evalúa swing Perfecto vs Abanico según PCI y timing', () => {
    const g = createGame(away, home, {
      totalInnings: 9,
      mode: 'ai',
      gameplayStyle: 'show',
    });
    const batter = away.lineup[3]; // 4to bat (poder alto)
    const pitcher = home.pitchers[0];

    const centerPlan = createPitchPlan('4SFB', 0, 0, pitcher, 100, 1, () => 0.5);
    // Swing exactamente sobre la bola y timing perfecto -> en juego
    const perfectHit = evaluateSwing(
      centerPlan,
      centerPlan.finalX,
      centerPlan.finalY + 0.25,
      0,
      'power',
      batter,
      pitcher,
      g,
      () => 0.5,
    );
    expect(perfectHit.kind).toBe('inPlay');
    expect(perfectHit.feedback.timingLabel).toBe('¡PERFECTO!');
    expect(perfectHit.feedback.exitVelo).toBeGreaterThanOrEqual(90);

    // Swing muy lejos del PCI -> Whiff (abanico)
    const whiff = evaluateSwing(centerPlan, -1.2, -1.2, 0, 'normal', batter, pitcher, g, () => 0.5);
    expect(whiff.kind).toBe('whiff');
  });

  it('permite intentar robo de base y relevo desde el Bullpen restaurando stamina', () => {
    let g = createGame(away, home, {
      totalInnings: 9,
      mode: 'ai',
      gameplayStyle: 'show',
    });
    const plan = createPitchPlan('4SFB', 0, 0, home.pitchers[0], 100, 1, () => 0.5);
    const hitFb = evaluateTakePitch(plan).feedback;

    // Poner corredor en 1B
    g = applyPitchInPlay(g, '1B', hitFb, { x: 600, y: 460, code: '1B' }).nextState;
    expect(g.bases.first).not.toBeNull();

    // Robo exitoso (roll = 0.05) -> corredor pasa a 2B
    const stealOk = applyStolenBaseAttempt(g, 0.05);
    expect(stealOk.safe).toBe(true);
    expect(stealOk.nextState.bases.first).toBeNull();
    expect(stealOk.nextState.bases.second).not.toBeNull();

    // Desgaste y relevo de bullpen
    g = stealOk.nextState;
    expect(g.pitcherStamina.home).toBeLessThan(100);
    const relieverId = home.pitchers[1].id;
    const relieved = changePitcher(g, 'home', relieverId);
    expect(relieved.home.pitcherId).toBe(relieverId);
    expect(relieved.pitcherStamina.home).toBe(100);
  });
});
