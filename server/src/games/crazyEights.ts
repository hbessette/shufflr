import { GameService } from "./gameServiceManager.ts";
import type {
  PlayingCard,
  StandardCardSuit,
  CrazyEightsState,
  CrazyEightsView,
  CrazyEightsOptions,
} from "@shufflr/shared";
import {
  gamePlayerLimits,
  zCrazyEightsMove,
  zCrazyEightsOptions,
  crazyEightsDefaultOptions,
} from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import {
  buildDeck,
  drawN,
  removeCardByHandIndex,
  flipStartCard,
  shuffle,
} from "./cardGameLogic.ts";

const dealSize = (numPlayers: number) => (numPlayers === 2 ? 7 : 5);

function discardTop(state: CrazyEightsState): PlayingCard {
  return state.discardPile[state.discardPile.length - 1];
}

/**
 * Playable cards in crazy eights are always an 8, or the same suit/rank as the top card on the discard pile
 */
function canPlay(card: PlayingCard, activeSuit: StandardCardSuit, top: PlayingCard): boolean {
  return card.rank === "8" || card.suit === activeSuit || card.rank === top.rank;
}

export const crazyEightsLogic: GameLogic<CrazyEightsState, CrazyEightsView> = {
  minPlayers: gamePlayerLimits.crazyEights.min,
  maxPlayers: gamePlayerLimits.crazyEights.max,

  start: (numPlayers, rawOptions) => {
    const parsed = zCrazyEightsOptions.safeParse(rawOptions);
    const options: CrazyEightsOptions = parsed.success ? parsed.data : crazyEightsDefaultOptions;
    const combined: PlayingCard[] = [];
    for (let d = 0; d < options.deckCount; d++) combined.push(...buildDeck());
    const cardsPerPlayer = dealSize(numPlayers);
    const pile = shuffle(combined);

    const hands: PlayingCard[][] = [];
    for (let i = 0; i < numPlayers; i++) {
      hands.push(pile.splice(pile.length - cardsPerPlayer, cardsPerPlayer));
    }

    const { topCard, drawPile } = flipStartCard(pile, (c) => c.rank === "8");

    return {
      hands,
      drawPile,
      discardPile: [topCard],
      currentPlayer: 0,
      activeSuit: topCard.suit as StandardCardSuit,
      winner: null,
    };
  },

  update: (state, payload, playerIndex) => {
    const parsed = zCrazyEightsMove.safeParse(payload);
    if (!parsed.success) return null;
    if (playerIndex !== state.currentPlayer) return null;
    if (state.winner !== null) return null;

    const move = parsed.data;
    const top = discardTop(state);
    const numPlayers = state.hands.length;
    const next = (state.currentPlayer + 1) % numPlayers;

    if (move.type === "draw") {
      const hand = state.hands[playerIndex];
      const one = drawN(1, hand, state.drawPile, state.discardPile);
      const newHands = [...state.hands];
      newHands[playerIndex] = one.hand;
      return {
        ...state,
        hands: newHands,
        drawPile: one.drawPile,
        discardPile: one.discardPile,
        currentPlayer: next,
      };
    }

    // move.type === "playCard"
    const removed = removeCardByHandIndex(state.hands[playerIndex], move.handIndex);
    if (!removed) return null;

    const { card, nextHand } = removed;
    if (!canPlay(card, state.activeSuit, top)) return null;
    if (card.rank === "8" && !move.declaredSuit) return null;

    const newHands = [...state.hands];
    newHands[playerIndex] = nextHand;

    const newActiveSuit = card.rank === "8" ? move.declaredSuit! : (card.suit as StandardCardSuit);
    const winner = nextHand.length === 0 ? playerIndex : null;

    return {
      ...state,
      hands: newHands,
      discardPile: [...state.discardPile, card],
      currentPlayer: winner !== null ? state.currentPlayer : next,
      activeSuit: newActiveSuit,
      winner,
    };
  },

  isDone: (state) => state.winner !== null,

  viewAs: (state, playerIndex) => ({
    myHand: playerIndex >= 0 ? (state.hands[playerIndex] ?? []) : [],
    handCounts: state.hands.map((h) => h.length),
    discardTop: discardTop(state),
    drawPileCount: state.drawPile.length,
    currentPlayer: state.currentPlayer,
    activeSuit: state.activeSuit,
    winner: state.winner,
    myIndex: playerIndex,
  }),

  tagView: (view) => ({ type: "crazyEights", view }),

  describeMove: (prev, next, payload, playerIndex) => {
    const parsed = zCrazyEightsMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;
    if (move.type === "draw") return " drew a card";
    const card = prev.hands[playerIndex]?.[move.handIndex];
    if (!card) return " played a card";
    const cardStr = `${card.rank} of ${card.suit}`;
    const playMsg =
      card.rank === "8" && move.declaredSuit
        ? ` played ${cardStr} and declared ${move.declaredSuit}`
        : ` played ${cardStr}`;
    return next.winner !== null ? `${playMsg} and won the game.` : playMsg;
  },
};

export const crazyEightsGameService = new GameService<CrazyEightsState, CrazyEightsView>(
  crazyEightsLogic,
);
