import { describe, expect, it } from 'vitest';
import { buildPlayDeck, PLAY_CARD_TEMPLATES, TACTICAL_CARD_TEMPLATES } from '../../data/cardDeck';
import { getTeamById } from '../../data/leagueTeams';
import type { GameState, PlayCard, TacticalCard, TacticalCardId } from '../../types/baseball';
import {
  armTacticalCard,
  canPlayTacticalCard,
  drawPlayCard,
  getStealSuccessChance,
  resolveEagleEyeChoice,
} from '../cardEngine';
import { createGame } from '../gameEngine';

function makeTactical(id: TacticalCardId): TacticalCard {
  const tpl = TACTICAL_CARD_TEMPLATES.find((t) => t.id === id)!;
  return {
    instanceId: `test-tac-${id}`,
    id: tpl.id,
    side: tpl.side,
    title: tpl.title,
    shortTitle: tpl.shortTitle,
    description: tpl.description,
    emoji: tpl.emoji,
    immediate: tpl.immediate,
  };
}

function findCard(templateId: string): PlayCard {
  const card = buildPlayDeck().find((c) => c.templateId === templateId);
  if (!card) throw new Error(`Missing template ${templateId}`);
  return card;
}

describe('Mazo de 56 Cartas y Motor de Cartas (cardEngine)', () => {
  const away = getTeamById('tac');
  const home = getTeamById('cac');

  it('construye exactamente 56 cartas: 42 jugadas, 6 eventos y 8 Jokers únicos', () => {
    const deck = buildPlayDeck();
    expect(deck).toHaveLength(56);

    const jokers = deck.filter((c) => c.category === 'joker');
    const events = deck.filter((c) => c.category === 'event');
    const regular = deck.filter((c) => c.category !== 'joker' && c.category !== 'event');
    expect(regular).toHaveLength(42);
    expect(events).toHaveLength(6);
    expect(jokers).toHaveLength(8);

    const uniqueJokers = new Set(jokers.map((j) => j.jokerId));
    expect(uniqueJokers.size).toBe(8);
    expect(PLAY_CARD_TEMPLATES.reduce((acc, t) => acc + t.count, 0)).toBe(56);
  });

  it('rebaraja automáticamente el descarte cuando el mazo se agota y recarga +1 táctica al cambiar entrada', () => {
    let g = createGame(away, home, { totalInnings: 3, mode: 'hotseat', gameplayStyle: 'cards' });
    expect(g.cardState?.drawPile).toHaveLength(56);
    expect(g.cardState?.hands.away).toHaveLength(3);
    expect(g.cardState?.hands.home).toHaveLength(3);

    // Poner solo 1 carta de SO en drawPile y 2 en discardPile -> al sacar 2 cartas debe rebarajar
    const soCard = findCard('so');
    g = {
      ...g,
      cardState: {
        ...g.cardState!,
        drawPile: [{ ...soCard, instanceId: 'so-1' }],
        discardPile: [
          { ...soCard, instanceId: 'so-2' },
          { ...soCard, instanceId: 'so-3' },
          { ...soCard, instanceId: 'so-4' },
        ],
        hands: {
          away: [makeTactical('clutch_swing')], // 1 carta -> al cambiar media entrada recarga a 2
          home: [makeTactical('golden_glove')],
        },
      },
    };

    g = drawPlayCard(g, () => 0.5).nextState; // Out 1 (drawPile queda 0)
    expect(g.cardState?.drawPile).toHaveLength(0);
    g = drawPlayCard(g, () => 0.5).nextState; // Out 2 (rebaraja 4 cartas y saca 1)
    expect(g.cardState?.reshuffleCount).toBe(1);

    // Out 3 -> cambia a baja 1ª y recarga +1 carta táctica a ambos equipos
    g = drawPlayCard(g, () => 0.5).nextState;
    expect(g.half).toBe('bottom');
    expect(g.cardState?.hands.away).toHaveLength(2);
    expect(g.cardState?.hands.home).toHaveLength(2);
  });

  it('resuelve los 8 Jokers chuscos deterministamente', () => {
    const base = createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' });

    // 1. brawl: Pelotazo -> 1B, rival pierde 1 táctica y fuerza relevo de pitcher
    const brawlGame = {
      ...base,
      cardState: { ...base.cardState!, drawPile: [findCard('joker-brawl')] },
    };
    const brawlRes = drawPlayCard(brawlGame, () => 0.5);
    expect(brawlRes.nextState.bases.first?.playerId).toBe(away.lineup[0].id);
    expect(brawlRes.nextState.cardState?.hands.home).toHaveLength(2);
    expect(brawlRes.nextState.home.pitcherId).not.toBe(base.home.pitcherId);
    expect(brawlRes.playEvent?.isJoker).toBe(true);

    // 2. dog_on_field: Sin out ni AB, repite bateador y roba +1 táctica (si < 3)
    const dogGame = {
      ...base,
      cardState: {
        ...base.cardState!,
        drawPile: [findCard('joker-dog')],
        hands: { ...base.cardState!.hands, away: [makeTactical('bunt')] },
      },
    };
    const dogRes = drawPlayCard(dogGame, () => 0.5);
    expect(dogRes.nextState.away.batterIndex).toBe(0);
    expect(dogRes.nextState.outs).toBe(0);
    expect(dogRes.nextState.cardState?.hands.away).toHaveLength(2);

    // 3. blind_ump: <0.5 BB / >=0.5 SO
    const umpWalk = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-ump')] } },
      () => 0.2,
    );
    expect(umpWalk.playEvent?.effectiveCode).toBe('BB');
    const umpSo = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-ump')] } },
      () => 0.8,
    );
    expect(umpSo.playEvent?.effectiveCode).toBe('SO');

    // 4. crazy_bounce: 2B + 1 error defensivo
    const bounceRes = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-bounce')] } },
      () => 0.5,
    );
    expect(bounceRes.playEvent?.effectiveCode).toBe('2B');
    expect(bounceRes.nextState.home.errors).toBe(1);

    // 5. beer_vendor: con bases vacías -> 1B; con corredor -> WP sin cambiar bateador
    const vendorEmpty = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-vendor')] } },
      () => 0.5,
    );
    expect(vendorEmpty.playEvent?.effectiveCode).toBe('1B');
    const vendorLoaded = drawPlayCard(
      {
        ...vendorEmpty.nextState,
        cardState: { ...vendorEmpty.nextState.cardState!, drawPile: [findCard('joker-vendor')] },
      },
      () => 0.5,
    );
    expect(vendorLoaded.playEvent?.effectiveCode).toBe('WP');
    expect(vendorLoaded.nextState.bases.second?.playerId).toBe(away.lineup[0].id);
    expect(vendorLoaded.nextState.away.batterIndex).toBe(1);

    // 6. stadium_wave: BB + +1 táctica si < 3
    const waveRes = drawPlayCard(
      {
        ...base,
        cardState: {
          ...base.cardState!,
          drawPile: [findCard('joker-wave')],
          hands: { ...base.cardState!.hands, away: [] },
        },
      },
      () => 0.5,
    );
    expect(waveRes.playEvent?.effectiveCode).toBe('BB');
    expect(waveRes.nextState.cardState?.hands.away).toHaveLength(1);

    // 7. broken_glove: ERR
    const gloveRes = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-glove')] } },
      () => 0.5,
    );
    expect(gloveRes.playEvent?.effectiveCode).toBe('ERR');
    expect(gloveRes.nextState.home.errors).toBe(1);

    // 8. corked_bat: <0.5 GO y pierde 1 táctica / >=0.5 3B
    const corkCaught = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-cork')] } },
      () => 0.2,
    );
    expect(corkCaught.playEvent?.effectiveCode).toBe('GO');
    expect(corkCaught.nextState.cardState?.hands.away).toHaveLength(2);
    const corkSafe = drawPlayCard(
      { ...base, cardState: { ...base.cardState!, drawPile: [findCard('joker-cork')] } },
      () => 0.8,
    );
    expect(corkSafe.playEvent?.effectiveCode).toBe('3B');
  });

  it('aplica las 8 cartas tácticas y valida situación + ratings + fatiga', () => {
    let g = createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' });

    // No se puede robar base sin corredores
    expect(canPlayTacticalCard(g, 'away', makeTactical('steal'))).toBe(false);

    // 1. Poner corredor rápido en 1B y probar Steal + Bunt + Intentional Walk
    g = {
      ...g,
      bases: {
        first: { playerId: away.lineup[0].id, playerName: away.lineup[0].name, playerNumber: 7 },
        second: null,
        third: null,
      },
      cardState: {
        ...g.cardState!,
        hands: {
          away: [
            makeTactical('steal'),
            makeTactical('bunt'),
            makeTactical('clutch_swing'),
          ],
          home: [
            makeTactical('intentional_walk'),
            makeTactical('golden_glove'),
            makeTactical('tight_pitch'),
          ],
        },
      },
    };
    expect(getStealSuccessChance(g)).toBeGreaterThanOrEqual(28);
    expect(canPlayTacticalCard(g, 'away', makeTactical('steal'))).toBe(true);

    // Robo exitoso
    g = armTacticalCard(g, 'away', 'test-tac-steal', () => 0.05).nextState;
    expect(g.bases.second?.playerId).toBe(away.lineup[0].id);
    expect(g.bases.first).toBeNull();

    // Boleto intencional desde defensa
    g = armTacticalCard(g, 'home', 'test-tac-intentional_walk', () => 0.5).nextState;
    expect(g.bases.first).not.toBeNull();

    // Toque sorpresa desde ofensiva (sacrificio que avanza 2ª->3ª y 1ª->2ª)
    g = armTacticalCard(g, 'away', 'test-tac-bunt', () => 0.9).nextState;
    expect(g.outs).toBe(1);
    expect(g.bases.third?.playerId).toBe(away.lineup[0].id);

    // Swing Clutch convierte 1B en 2B (y con poder>=80 convierte FO en 1B)
    g = {
      ...g,
      away: { ...g.away, batterIndex: 3 }, // 4to bat tiene poder >= 80
      cardState: {
        ...g.cardState!,
        drawPile: [findCard('fo')],
        hands: { ...g.cardState!.hands, away: [makeTactical('clutch_swing')] },
      },
    };
    g = armTacticalCard(g, 'away', 'test-tac-clutch_swing').nextState;
    const clutchRes = drawPlayCard(g, () => 0.5);
    expect(clutchRes.playEvent?.effectiveCode).toBe('1B');

    // Ojo de Águila revela 2 cartas y deja elegir la segunda (HR)
    let eagleGame: GameState = {
      ...createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' }),
      cardState: {
        ...g.cardState!,
        armedOffense: null,
        armedDefense: null,
        drawPile: [findCard('so'), findCard('hr')],
        hands: { away: [makeTactical('eagle_eye')], home: [] },
      },
    };
    eagleGame = armTacticalCard(eagleGame, 'away', 'test-tac-eagle_eye').nextState;
    const peek = drawPlayCard(eagleGame, () => 0.5);
    expect(peek.awaitingEagleEye).toBe(true);
    expect(peek.nextState.cardState?.eagleEyeChoices).toHaveLength(2);
    const chosenHr = resolveEagleEyeChoice(peek.nextState, 1, () => 0.5);
    expect(chosenHr.playEvent?.effectiveCode).toBe('HR');

    // Guante de Oro transforma 2B en FO; Picheo Cerrado anula HR y saca SO siguiente
    let defGame = createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' });
    defGame = {
      ...defGame,
      cardState: {
        ...defGame.cardState!,
        drawPile: [findCard('2b')],
        hands: { away: [], home: [makeTactical('golden_glove')] },
      },
    };
    defGame = armTacticalCard(defGame, 'home', 'test-tac-golden_glove').nextState;
    expect(drawPlayCard(defGame, () => 0.5).playEvent?.effectiveCode).toBe('FO');

    let tightGame = createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' });
    tightGame = {
      ...tightGame,
      cardState: {
        ...tightGame.cardState!,
        drawPile: [findCard('hr'), findCard('so')],
        hands: { away: [], home: [makeTactical('tight_pitch')] },
      },
    };
    tightGame = armTacticalCard(tightGame, 'home', 'test-tac-tight_pitch').nextState;
    expect(drawPlayCard(tightGame, () => 0.5).playEvent?.effectiveCode).toBe('SO');

    // Cuadro Adentro convierte GO en DP con corredor en 1ª
    let infieldGame = createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' });
    infieldGame = {
      ...infieldGame,
      bases: {
        first: { playerId: away.lineup[0].id, playerName: away.lineup[0].name, playerNumber: 7 },
        second: null,
        third: null,
      },
      cardState: {
        ...infieldGame.cardState!,
        drawPile: [findCard('go')],
        hands: { away: [], home: [makeTactical('infield_in')] },
      },
    };
    infieldGame = armTacticalCard(infieldGame, 'home', 'test-tac-infield_in').nextState;
    expect(drawPlayCard(infieldGame, () => 0.5).playEvent?.effectiveCode).toBe('DP');

    // Fatiga del pitcher (<30% energía) convierte 30% de outs fáciles en 1B
    const tiredGame = {
      ...createGame(away, home, { totalInnings: 9, mode: 'hotseat', gameplayStyle: 'cards' }),
      pitcherStamina: { away: 100, home: 22 },
      cardState: {
        ...g.cardState!,
        armedOffense: null,
        armedDefense: null,
        drawPile: [findCard('go')],
      },
    };
    const tiredRes = drawPlayCard(tiredGame, () => 0.1); // < 0.30
    expect(tiredRes.playEvent?.effectiveCode).toBe('1B');
  });
});
