import {
  buildPlayDeck,
  createInitialCardState,
  drawTacticalCard,
  shuffleCards,
} from '../data/cardDeck';
import type {
  CardGameState,
  GameState,
  OutcomeCode,
  PlayCard,
  PlayLogEntry,
  TacticalCard,
  Team,
} from '../types/baseball';
import {
  applyOutcomeCode,
  applyStolenBaseAttempt,
  changePitcher,
  createGame,
  getAvailableRelievers,
  getCurrentBatter,
  getCurrentPitcher,
  getStealTargetInfo,
  isAiTurn,
  makeSyntheticOutcome,
} from './gameEngine';

export { createInitialCardState, shuffleCards };

export interface CardDrawResult {
  nextState: GameState;
  playEvent: PlayLogEntry | null;
  awaitingEagleEye?: boolean;
}

export interface TacticalPlayResult {
  nextState: GameState;
  playEvent: PlayLogEntry | null;
  message: string;
}

function cloneCardState(cs: CardGameState): CardGameState {
  return {
    drawPile: [...cs.drawPile],
    discardPile: [...cs.discardPile],
    reshuffleCount: cs.reshuffleCount,
    hands: {
      away: [...cs.hands.away],
      home: [...cs.hands.home],
    },
    armedOffense: cs.armedOffense,
    armedDefense: cs.armedDefense,
    eagleEyeChoices: cs.eagleEyeChoices ? [...cs.eagleEyeChoices] : null,
    lastCardPlayed: cs.lastCardPlayed,
    lastTacticalTriggered: cs.lastTacticalTriggered,
    lastJokerPopup: cs.lastJokerPopup,
  };
}

function ensureCardState(state: GameState): CardGameState {
  return state.cardState ? cloneCardState(state.cardState) : createInitialCardState();
}

function drawTopPlayCard(
  cs: CardGameState,
  rng: () => number,
): { card: PlayCard; cardState: CardGameState } {
  const next = cloneCardState(cs);
  if (next.drawPile.length === 0) {
    const source = next.discardPile.length > 0 ? next.discardPile : buildPlayDeck();
    next.drawPile = shuffleCards(source, rng);
    next.discardPile = [];
    next.reshuffleCount += 1;
  }
  const card = next.drawPile.shift()!;
  return { card, cardState: next };
}

function rechargeHandsOnHalfChange(
  prevState: GameState,
  nextState: GameState,
  cs: CardGameState,
  rng: () => number,
): CardGameState {
  if (nextState.isFinished) return cs;
  if (nextState.half === prevState.half && nextState.inning === prevState.inning) {
    return cs;
  }
  const updated = cloneCardState(cs);
  const seqBase = (nextState.playSeq ?? 0) * 10 + 50;
  if (updated.hands.away.length < 3) {
    updated.hands.away.push(drawTacticalCard(updated.hands.away, rng, seqBase + 1));
  }
  if (updated.hands.home.length < 3) {
    updated.hands.home.push(drawTacticalCard(updated.hands.home, rng, seqBase + 2));
  }
  return updated;
}

export function getStealSuccessChance(state: GameState): number {
  const info = getStealTargetInfo(state);
  return info.canSteal ? Math.round(info.probability * 100) : 0;
}

export function canPlayTacticalCard(
  state: GameState,
  side: 'away' | 'home',
  card: TacticalCard,
): boolean {
  if (state.isFinished || state.gameplayStyle !== 'cards') return false;
  const cs = state.cardState;
  if (!cs || cs.eagleEyeChoices) return false;

  const battingSide: 'away' | 'home' = state.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = state.half === 'top' ? 'home' : 'away';

  if (card.side === 'offense') {
    if (side !== battingSide) return false;
    if (!card.immediate && cs.armedOffense !== null) return false;
    if (card.id === 'steal') {
      return getStealTargetInfo(state).canSteal;
    }
    if (card.id === 'bunt') {
      if (state.outs >= 2) return false;
      const batter = getCurrentBatter(state);
      const hasRunner = Boolean(state.bases.first || state.bases.second || state.bases.third);
      return hasRunner || (batter.ratings?.speed ?? 70) >= 82;
    }
    return true;
  }

  // defense
  if (side !== fieldingSide) return false;
  if (!card.immediate && cs.armedDefense !== null) return false;
  return true;
}

export function armTacticalCard(
  state: GameState,
  side: 'away' | 'home',
  instanceId: string,
  rng: () => number = Math.random,
): TacticalPlayResult {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }
  const cs = ensureCardState(state);
  const idx = cs.hands[side].findIndex((c) => c.instanceId === instanceId);
  if (idx === -1) {
    throw new Error('La carta táctica no está en la mano.');
  }
  const card = cs.hands[side][idx];
  if (!canPlayTacticalCard({ ...state, cardState: cs }, side, card)) {
    throw new Error(`No se puede jugar ${card.title} en esta situación.`);
  }

  // Remover de la mano
  cs.hands[side] = cs.hands[side].filter((c) => c.instanceId !== instanceId);

  if (!card.immediate) {
    if (card.side === 'offense') {
      cs.armedOffense = card;
    } else {
      cs.armedDefense = card;
    }
    cs.lastTacticalTriggered = `${card.emoji} ${card.title} armada para este turno.`;
    return {
      nextState: {
        ...state,
        cardState: cs,
      },
      playEvent: null,
      message: cs.lastTacticalTriggered,
    };
  }

  // Cartas tácticas inmediatas
  if (card.id === 'steal') {
    const stealRes = applyStolenBaseAttempt(state, rng());
    const nextSeq = (stealRes.nextState.playSeq ?? stealRes.nextState.playLog.length) + 1;
    const batter = getCurrentBatter(state);
    const pitcher = getCurrentPitcher(state);
    const battingTeamId = state.half === 'top' ? state.away.teamId : state.home.teamId;
    const syntheticCode: OutcomeCode = stealRes.safe ? 'WP' : 'GO';
    const playEvent: PlayLogEntry = {
      id: `play-${nextSeq}`,
      inning: state.inning,
      half: state.half,
      battingTeamId,
      batterId: batter.id,
      batterName: batter.name,
      batterNumber: batter.number,
      pitcherId: pitcher.id,
      pitcherName: pitcher.name,
      outcome: makeSyntheticOutcome(syntheticCode, stealRes.safe ? 'event' : 'out'),
      effectiveCode: syntheticCode,
      cardTag: 'ROBO',
      cardTitle: card.title,
      cardEmoji: card.emoji,
      tacticalNote: stealRes.safe ? '⚡ ¡Robo exitoso!' : '⚡ ¡Atrapado en intento de robo!',
      runsScored: 0,
      rbi: 0,
      outsAfter: stealRes.nextState.outs,
      description: stealRes.description,
      isWalkOff: false,
      previousBases: state.bases,
    };
    cs.lastTacticalTriggered = stealRes.description;
    cs.lastJokerPopup = null;
    const rechargedCs = rechargeHandsOnHalfChange(state, stealRes.nextState, cs, rng);
    return {
      nextState: {
        ...stealRes.nextState,
        playSeq: nextSeq,
        playLog: [playEvent, ...stealRes.nextState.playLog],
        lastPlay: playEvent,
        cardState: rechargedCs,
      },
      playEvent,
      message: stealRes.description,
    };
  }

  if (card.id === 'bunt') {
    const batter = getCurrentBatter(state);
    const speed = batter.ratings?.speed ?? 72;
    const isBuntHit = speed >= 82 && !state.bases.third && rng() < 0.35;
    const code: OutcomeCode = isBuntHit ? '1B' : 'BUNT';
    const res = applyOutcomeCode(state, code, {
      outcome: makeSyntheticOutcome(code, isBuntHit ? 'hit' : 'out'),
      cardTag: 'TOQUE',
      cardTitle: card.title,
      cardEmoji: card.emoji,
      tacticalNote: isBuntHit
        ? `⚾ ¡Toque perfecto de ${batter.name}! Llega quieto a 1ª.`
        : '⚾ Toque de sacrificio ejecutado.',
      customStaminaDrain: 4.0,
      customDescription: isBuntHit
        ? `¡TOQUE SORPRESA DE HIT! ${batter.name} aprovecha su velocidad (${speed}) y llega quieto a primera.`
        : undefined,
    });
    cs.lastTacticalTriggered = res.playEvent.tacticalNote ?? card.title;
    cs.lastJokerPopup = null;
    const rechargedCs = rechargeHandsOnHalfChange(state, res.nextState, cs, rng);
    return {
      nextState: {
        ...res.nextState,
        cardState: rechargedCs,
      },
      playEvent: res.playEvent,
      message: res.playEvent.description,
    };
  }

  // intentional_walk
  const batter = getCurrentBatter(state);
  const res = applyOutcomeCode(state, 'BB', {
    outcome: makeSyntheticOutcome('BB', 'walk'),
    cardTag: 'BOLETO',
    cardTitle: card.title,
    cardEmoji: card.emoji,
    tacticalNote: '🛑 Boleto Intencional ordenado por el manager.',
    customStaminaDrain: 2.5,
    customDescription: `🛑 Boleto Intencional para ${batter.name}. Avanza a primera sin tirarle.`,
  });
  cs.lastTacticalTriggered = res.playEvent.tacticalNote ?? card.title;
  cs.lastJokerPopup = null;
  const rechargedCs = rechargeHandsOnHalfChange(state, res.nextState, cs, rng);
  return {
    nextState: {
      ...res.nextState,
      cardState: rechargedCs,
    },
    playEvent: res.playEvent,
    message: res.playEvent.description,
  };
}

function scoreCardForAi(card: PlayCard): number {
  if (card.category === 'joker') {
    if (card.jokerId === 'crazy_bounce' || card.jokerId === 'stadium_wave' || card.jokerId === 'broken_glove') {
      return 65;
    }
    return 45;
  }
  switch (card.code) {
    case 'HR':
      return 100;
    case '3B':
      return 90;
    case '2B':
      return 80;
    case '1B':
      return 70;
    case 'BB':
    case 'HBP':
      return 60;
    case 'ERR':
      return 58;
    case 'WP':
      return 55;
    case 'SF':
      return 48;
    case 'FO':
    case 'PO':
    case 'GO':
      return 20;
    case 'SO':
      return 15;
    case 'DP':
      return 5;
    default:
      return 30;
  }
}

export function drawPlayCard(
  state: GameState,
  rng: () => number = Math.random,
): CardDrawResult {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }
  const cs = ensureCardState(state);

  if (cs.eagleEyeChoices && cs.eagleEyeChoices.length > 0) {
    return resolveEagleEyeChoice(state, 0, rng);
  }

  // Ojo de Águila armado en ofensiva
  if (cs.armedOffense?.id === 'eagle_eye') {
    const d1 = drawTopPlayCard(cs, rng);
    const d2 = drawTopPlayCard(d1.cardState, rng);
    const choices = [d1.card, d2.card];

    if (isAiTurn(state)) {
      const bestIdx = scoreCardForAi(choices[0]) >= scoreCardForAi(choices[1]) ? 0 : 1;
      const unchosen = choices[1 - bestIdx];
      const nextCs = cloneCardState(d2.cardState);
      nextCs.discardPile.push(unchosen);
      return resolveDrawnCard(state, choices[bestIdx], nextCs, rng, true);
    }

    const waitingCs = cloneCardState(d2.cardState);
    waitingCs.eagleEyeChoices = choices;
    return {
      nextState: {
        ...state,
        cardState: waitingCs,
      },
      playEvent: null,
      awaitingEagleEye: true,
    };
  }

  const { card, cardState } = drawTopPlayCard(cs, rng);
  return resolveDrawnCard(state, card, cardState, rng, false);
}

export function resolveEagleEyeChoice(
  state: GameState,
  chosenIndex: 0 | 1,
  rng: () => number = Math.random,
): CardDrawResult {
  if (state.isFinished) {
    throw new Error('El partido ya terminó.');
  }
  const cs = ensureCardState(state);
  if (!cs.eagleEyeChoices || cs.eagleEyeChoices.length === 0) {
    throw new Error('No hay selección pendiente de Ojo de Águila.');
  }
  const idx = chosenIndex === 1 && cs.eagleEyeChoices.length > 1 ? 1 : 0;
  const chosen = cs.eagleEyeChoices[idx];
  for (let i = 0; i < cs.eagleEyeChoices.length; i++) {
    if (i !== idx) {
      cs.discardPile.push(cs.eagleEyeChoices[i]);
    }
  }
  cs.eagleEyeChoices = null;
  return resolveDrawnCard(state, chosen, cs, rng, true);
}

function resolveDrawnCard(
  state: GameState,
  initialCard: PlayCard,
  csInput: CardGameState,
  rng: () => number,
  usedEagleEye: boolean,
): CardDrawResult {
  let cs = cloneCardState(csInput);
  let activeCard = initialCard;
  cs.discardPile.push(activeCard);

  const battingSide: 'away' | 'home' = state.half === 'top' ? 'away' : 'home';
  const fieldingSide: 'away' | 'home' = state.half === 'top' ? 'home' : 'away';
  const batter = getCurrentBatter(state);
  const pitcher = getCurrentPitcher(state);
  const tacticalNotes: string[] = [];

  if (usedEagleEye) {
    tacticalNotes.push('🦅 Ojo de Águila eligió la jugada.');
  }

  // 1. Picheo Cerrado (Defensa): si sale hit/HR no-Joker, anula y roba reemplazo
  if (
    cs.armedDefense?.id === 'tight_pitch' &&
    activeCard.category !== 'joker' &&
    (activeCard.code === '1B' ||
      activeCard.code === '2B' ||
      activeCard.code === '3B' ||
      activeCard.code === 'HR')
  ) {
    const replacement = drawTopPlayCard(cs, rng);
    cs = replacement.cardState;
    cs.discardPile.push(replacement.card);
    tacticalNotes.push(`🎯 Picheo Cerrado anuló ${activeCard.title}!`);
    activeCard = replacement.card;
  }

  // Limpiar tácticas armadas después de consumir el turno
  const armedOff = cs.armedOffense;
  const armedDef = cs.armedDefense;
  cs.armedOffense = null;
  cs.armedDefense = null;

  // 2. Caso especial Joker: Perrito en el Campo (no cuenta out ni AB, repite turno, +1 táctica)
  if (activeCard.category === 'joker' && activeCard.jokerId === 'dog_on_field') {
    if (cs.hands[battingSide].length < 3) {
      cs.hands[battingSide].push(
        drawTacticalCard(cs.hands[battingSide], rng, (state.playSeq ?? 0) + 77),
      );
      tacticalNotes.push('🐕 ¡Robas +1 carta táctica!');
    }
    const nextSeq = (state.playSeq ?? state.playLog.length) + 1;
    const desc = `🐕 ¡PERRITO EN EL CAMPO! Un lomito se mete al diamante, detiene el juego y ${batter.name} repite turno.`;
    const playEvent: PlayLogEntry = {
      id: `play-${nextSeq}`,
      inning: state.inning,
      half: state.half,
      battingTeamId: state[battingSide].teamId,
      batterId: batter.id,
      batterName: batter.name,
      batterNumber: batter.number,
      pitcherId: pitcher.id,
      pitcherName: pitcher.name,
      outcome: makeSyntheticOutcome('WP', 'joker'),
      effectiveCode: 'WP',
      cardTag: 'JOKER',
      cardTitle: activeCard.title,
      cardEmoji: activeCard.emoji,
      isJoker: true,
      tacticalNote: tacticalNotes.join(' ') || undefined,
      runsScored: 0,
      rbi: 0,
      outsAfter: state.outs,
      description: desc,
      isWalkOff: false,
      previousBases: state.bases,
    };
    cs.lastCardPlayed = activeCard;
    cs.lastTacticalTriggered = tacticalNotes.join(' ') || null;
    cs.lastJokerPopup = {
      title: activeCard.title,
      subtitle: activeCard.subtitle,
      emoji: activeCard.emoji,
    };
    return {
      nextState: {
        ...state,
        playSeq: nextSeq,
        playLog: [playEvent, ...state.playLog],
        lastPlay: playEvent,
        cardState: cs,
      },
      playEvent,
    };
  }

  // 3. Determinar código base y efectos específicos de Jokers
  let code: OutcomeCode = activeCard.code;
  let advanceBatter = code !== 'WP';
  let extraErrors = 0;
  let customDescription: string | undefined;
  let forceBrawlRelief = false;

  if (activeCard.category === 'joker') {
    switch (activeCard.jokerId) {
      case 'brawl': {
        code = 'HBP';
        advanceBatter = true;
        forceBrawlRelief = true;
        if (cs.hands[fieldingSide].length > 0) {
          cs.hands[fieldingSide].pop();
          tacticalNotes.push('🥊 Rival perdió 1 táctica en la bronca.');
        }
        customDescription = `🥊 ¡VACIADO DE BANCAS! Pelotazo a ${batter.name} desata trifulca; camina a primera y obligan cambio en la loma.`;
        break;
      }
      case 'blind_ump': {
        if (rng() < 0.5) {
          code = 'BB';
          customDescription = `🕶️ ¡AMPÁYER CIEGO! Canta bola cuatro en pleno centro; ${batter.name} recibe Base por Bolas regalada.`;
        } else {
          code = 'SO';
          customDescription = `🕶️ ¡AMPÁYER CIEGO! Canta strike tres a la altura de las orejas; ${batter.name} se va ponchado protestando.`;
        }
        break;
      }
      case 'crazy_bounce': {
        code = '2B';
        extraErrors = 1;
        customDescription = `🤪 ¡REBOTE LOCO! La bola pega en la cubeta del dugout; ${batter.name} se apunta Doble cómico con Error defensivo.`;
        break;
      }
      case 'beer_vendor': {
        const hasRunners = Boolean(state.bases.first || state.bases.second || state.bases.third);
        if (hasRunners) {
          code = 'WP';
          advanceBatter = false;
          customDescription = `🌮 ¡PELOTAZO AL VENDEDOR! Lluvia de salsa en el cuadro: todos los corredores avanzan 1 base y ${batter.name} sigue bateando.`;
        } else {
          code = '1B';
          advanceBatter = true;
          customDescription = `🌮 ¡PELOTAZO AL VENDEDOR! Rebote milagroso en la canasta de tacos: Sencillo de suerte para ${batter.name}.`;
        }
        break;
      }
      case 'stadium_wave': {
        code = 'BB';
        if (cs.hands[battingSide].length < 3) {
          cs.hands[battingSide].push(
            drawTacticalCard(cs.hands[battingSide], rng, (state.playSeq ?? 0) + 91),
          );
          tacticalNotes.push('🌊 ¡La Ola te regala +1 carta táctica!');
        }
        customDescription = `🌊 ¡OLA GIGANTE! La grada distrae al pitcher: ${batter.name} camina con Base por Bolas.`;
        break;
      }
      case 'broken_glove': {
        code = 'ERR';
        customDescription = `🕳️ ¡GUANTE ROTO! La pelota atraviesa la red del guante; ${batter.name} llega a primera por Error.`;
        break;
      }
      case 'corked_bat': {
        if (rng() < 0.5) {
          code = 'GO';
          if (cs.hands[battingSide].length > 0) {
            cs.hands[battingSide].pop();
            tacticalNotes.push('🪵 ¡Descubrieron el corcho! Pierdes 1 táctica.');
          }
          customDescription = `🪵 ¡BATE DE CORCHO DESCUBIERTO! El ampáyer parte el bate de ${batter.name}: Out automático en primera.`;
        } else {
          code = '3B';
          customDescription = `🪵 ¡BATE DE CORCHO! Pasa la revisión de milagro y ${batter.name} conecta Triple al rincón.`;
        }
        break;
      }
    }
  }

  // 4. Tácticas de modificación (no alteran WP sin bateador)
  if (advanceBatter) {
    if (armedDef?.id === 'golden_glove' && (code === '1B' || code === '2B' || code === 'ERR')) {
      code = 'FO';
      customDescription = undefined;
      tacticalNotes.push('🧤 ¡Guante de Oro robó el imparable!');
    }

    if (armedDef?.id === 'infield_in') {
      if (code === 'SF') {
        code = 'FO';
        customDescription = undefined;
        tacticalNotes.push('🛡️ ¡Cuadro Adentro frenó el pisa y corre!');
      } else if ((code === 'GO' || code === 'FO') && state.bases.first && state.outs < 2) {
        code = 'DP';
        customDescription = undefined;
        tacticalNotes.push('🛡️ ¡Cuadro Adentro forzó el Doble Play!');
      }
    }

    if (armedOff?.id === 'clutch_swing') {
      if (code === '1B') {
        code = '2B';
        customDescription = undefined;
        tacticalNotes.push('🔥 ¡Swing Clutch estiró el sencillo a Doble!');
      } else if (code === '2B') {
        code = '3B';
        customDescription = undefined;
        tacticalNotes.push('🔥 ¡Swing Clutch estiró el doble a Triple!');
      } else if (code === '3B') {
        code = 'HR';
        customDescription = undefined;
        tacticalNotes.push('🔥 ¡Swing Clutch la sacó del parque!');
      } else if ((code === 'FO' || code === 'PO') && (batter.ratings?.power ?? 70) >= 80) {
        code = '1B';
        customDescription = undefined;
        tacticalNotes.push('🔥 ¡Swing Clutch + Poder (≥80) rompió la defensa!');
      }
    }

    // 5. Fatiga del lanzador en Modo Cartas (< 30% energía)
    const curStamina = state.pitcherStamina?.[fieldingSide] ?? 100;
    if (
      curStamina < 30 &&
      (code === 'GO' || code === 'FO' || code === 'PO') &&
      rng() < 0.3
    ) {
      code = '1B';
      customDescription = undefined;
      tacticalNotes.push('🥵 ¡Pitcher cansado! El batazo flojo cayó de hit.');
    }
  }

  const staminaDrain = (pitcher.ratings?.stamina ?? 80) >= 85 ? 4.5 : 6.0;

  const res = applyOutcomeCode(state, code, {
    outcome: makeSyntheticOutcome(
      code,
      activeCard.category === 'joker' ? 'joker' : undefined,
    ),
    cardTag: activeCard.category === 'joker' ? 'JOKER' : code,
    cardTitle: activeCard.title,
    cardEmoji: activeCard.emoji,
    isJoker: activeCard.category === 'joker',
    tacticalNote: tacticalNotes.join(' ') || undefined,
    advanceBatter,
    extraFieldingErrors: extraErrors,
    customStaminaDrain: staminaDrain,
    customDescription,
  });

  let finalGameState = res.nextState;

  // Aplicar relevo forzado o pérdida de stamina por ¡Vaciado de Bancas!
  if (forceBrawlRelief && !finalGameState.isFinished) {
    const relievers = getAvailableRelievers(finalGameState, fieldingSide);
    if (relievers.length > 0) {
      finalGameState = changePitcher(finalGameState, fieldingSide, relievers[0].id);
      tacticalNotes.push(`🔄 ${relievers[0].name} entra de relevo por la bronca.`);
    } else {
      finalGameState = {
        ...finalGameState,
        pitcherStamina: {
          ...finalGameState.pitcherStamina,
          [fieldingSide]: Math.max(
            15,
            Number(((finalGameState.pitcherStamina[fieldingSide] ?? 100) - 25).toFixed(1)),
          ),
        },
      };
    }
  }

  cs.lastCardPlayed = activeCard;
  cs.lastTacticalTriggered = tacticalNotes.join(' ') || null;
  cs.lastJokerPopup =
    activeCard.category === 'joker'
      ? {
          title: activeCard.title,
          subtitle: activeCard.subtitle,
          emoji: activeCard.emoji,
        }
      : null;

  cs = rechargeHandsOnHalfChange(state, finalGameState, cs, rng);

  return {
    nextState: {
      ...finalGameState,
      cardState: cs,
    },
    playEvent: res.playEvent,
  };
}

export function aiMaybeArmTactical(
  state: GameState,
  rng: () => number = Math.random,
): GameState {
  if (state.isFinished || state.gameplayStyle !== 'cards' || !state.cardState) {
    return state;
  }
  const battingSide: 'away' | 'home' = state.half === 'top' ? 'away' : 'home';
  if (!isAiTurn(state)) return state;
  if (rng() > 0.28) return state;

  const hand = state.cardState.hands[battingSide];
  const playable = hand.filter(
    (c) => c.side === 'offense' && canPlayTacticalCard(state, battingSide, c),
  );
  if (playable.length === 0) return state;

  // Priorizar robo si hay corredor rápido o clutch si hay corredores
  const preferred =
    playable.find((c) => c.id === 'clutch_swing') ??
    playable.find((c) => c.id === 'steal' && getStealSuccessChance(state) >= 62) ??
    playable.find((c) => c.id === 'eagle_eye') ??
    playable[0];

  if (!preferred) return state;
  try {
    return armTacticalCard(state, battingSide, preferred.instanceId, rng).nextState;
  } catch {
    return state;
  }
}

export function getRemainingCardCounts(cs: CardGameState): {
  total: number;
  maxTotal: number;
  hr: number;
  extraBase: number;
  singles: number;
  walks: number;
  outs: number;
  events: number;
  jokers: number;
} {
  let hr = 0;
  let extraBase = 0;
  let singles = 0;
  let walks = 0;
  let outs = 0;
  let events = 0;
  let jokers = 0;

  for (const c of cs.drawPile) {
    if (c.category === 'joker') {
      jokers += 1;
    } else if (c.category === 'event') {
      events += 1;
    } else if (c.code === 'HR') {
      hr += 1;
    } else if (c.code === '2B' || c.code === '3B') {
      extraBase += 1;
    } else if (c.code === '1B') {
      singles += 1;
    } else if (c.code === 'BB') {
      walks += 1;
    } else {
      outs += 1;
    }
  }

  return {
    total: cs.drawPile.length,
    maxTotal: cs.drawPile.length + cs.discardPile.length,
    hr,
    extraBase,
    singles,
    walks,
    outs,
    events,
    jokers,
  };
}

export function simulateHalfInning(state: GameState): GameState {
  if (state.isFinished) return state;
  const startInning = state.inning;
  const startHalf = state.half;
  let current = state;
  let guard = 0;

  while (
    !current.isFinished &&
    current.inning === startInning &&
    current.half === startHalf &&
    guard < 120
  ) {
    current = drawPlayCard(current).nextState;
    guard += 1;
  }
  return current;
}

export function simulateFullGame(
  awayTeam: Team,
  homeTeam: Team,
  totalInnings: 3 | 5 | 9,
  pitcherIndices?: { away: number; home: number },
  gameId?: string,
): GameState {
  let state = createGame(awayTeam, homeTeam, {
    totalInnings,
    mode: 'ai',
    gameplayStyle: 'cards',
    userSide: 'away',
    pitcherIndices,
    gameId,
  });

  let guard = 0;
  while (!state.isFinished && guard < 1500) {
    state = drawPlayCard(state).nextState;
    guard += 1;
  }
  while (!state.isFinished) {
    state = applyOutcomeCode(state, 'HR', {
      outcome: makeSyntheticOutcome('HR', 'hr'),
      cardTag: 'HR',
    }).nextState;
  }
  return state;
}
