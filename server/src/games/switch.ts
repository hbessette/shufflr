import { GameService } from "./gameServiceManager.ts";
import type { PlayingCard, StandardCardSuit, SwitchState, SwitchView } from "@shufflr/shared";
import { gamePlayerLimits, zSwitchMove } from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import { buildDeck, removeCardByHandIndex, drawN, flipStartCard } from "./cardGameLogic.ts";

const INITIAL_HAND_SIZE = 7;

// All ranks that trigger a special effect — skipped when flipping the starting discard card
const specialRanks = new Set(["A", "2", "8", "10", "J"]);

const isBlackJack = (c: PlayingCard) =>
  c.rank === "J" && (c.suit === "spades" || c.suit === "clubs");

const isRedJack = (c: PlayingCard) =>
  c.rank === "J" && (c.suit === "hearts" || c.suit === "diamonds");

function discardTop(state: SwitchState): PlayingCard {
  return state.discardPile[state.discardPile.length - 1];
}

/**
 * Returns true if `card` is a legal play given the current game state.
 *
 * When a draw penalty is pending, only stacking cards are allowed:
 *   - pending draw2  → another 2
 *   - pending blackJack → another Black Jack or a Red Jack (to counter)
 * Otherwise, standard shedding rules apply: Ace is wild, or card matches
 * the active suit or the top card's rank.
 */
function canPlayCard(card: PlayingCard, state: SwitchState, top: PlayingCard): boolean {
  if (state.pendingDraw?.type === "draw2") return card.rank === "2";
  if (state.pendingDraw?.type === "blackJack") return isBlackJack(card) || isRedJack(card);
  return card.rank === "A" || card.suit === state.activeSuit || card.rank === top.rank;
}

/** Advance the current player by `steps` seats in the current direction. */
function advance(current: number, numPlayers: number, direction: 1 | -1, steps = 1): number {
  return (((current + direction * steps) % numPlayers) + numPlayers) % numPlayers;
}

export const switchLogic: GameLogic<SwitchState, SwitchView> = {
  minPlayers: gamePlayerLimits.switch.min,
  maxPlayers: gamePlayerLimits.switch.max,

  start: (numPlayers) => {
    const deck = buildDeck();
    const pile = [...deck];

    const hands: PlayingCard[][] = [];
    for (let i = 0; i < numPlayers; i++) {
      hands.push(pile.splice(pile.length - INITIAL_HAND_SIZE, INITIAL_HAND_SIZE));
    }

    // Flip until we find a plain card — action cards are skipped so the game
    // starts in a clean state (no pending draws, clear active suit, etc.)
    const { topCard, drawPile } = flipStartCard(pile, (c) => specialRanks.has(c.rank));

    return {
      hands,
      drawPile,
      discardPile: [topCard],
      currentPlayer: 0,
      activeSuit: topCard.suit as StandardCardSuit,
      direction: 1,
      pendingDraw: null,
      winner: null,
    };
  },

  update: (state, payload, playerIndex) => {
    const parsed = zSwitchMove.safeParse(payload);
    if (!parsed.success) return null;
    if (playerIndex !== state.currentPlayer) return null;
    if (state.winner !== null) return null;

    const move = parsed.data;
    const numPlayers = state.hands.length;

    // ── draw ──────────────────────────────────────────────────────────────
    if (move.type === "draw") {
      const drawCount = state.pendingDraw?.count ?? 1;
      const result = drawN(drawCount, state.hands[playerIndex], state.drawPile, state.discardPile);
      const newHands = [...state.hands];
      newHands[playerIndex] = result.hand;
      return {
        ...state,
        hands: newHands,
        drawPile: result.drawPile,
        discardPile: result.discardPile,
        pendingDraw: null,
        currentPlayer: advance(state.currentPlayer, numPlayers, state.direction),
      };
    }

    // ── playCard ──────────────────────────────────────────────────────────
    const top = discardTop(state);
    const removed = removeCardByHandIndex(state.hands[playerIndex], move.handIndex);
    if (!removed) return null;

    const { card, nextHand } = removed;
    if (!canPlayCard(card, state, top)) return null;
    if (card.rank === "A" && !move.declaredSuit) return null; // Ace requires a declared suit

    const newHands = [...state.hands];
    newHands[playerIndex] = nextHand;

    const newActiveSuit = card.rank === "A" ? move.declaredSuit! : (card.suit as StandardCardSuit);
    const winner = nextHand.length === 0 ? playerIndex : null;

    if (winner !== null) {
      return {
        ...state,
        hands: newHands,
        discardPile: [...state.discardPile, card],
        activeSuit: newActiveSuit,
        winner,
      };
    }

    // Compute the effect of the played card
    let newDirection = state.direction;
    let newPendingDraw = null as SwitchState["pendingDraw"];
    let skipSteps = 1; // default: advance 1 seat

    if (card.rank === "2") {
      newPendingDraw = { count: (state.pendingDraw?.count ?? 0) + 2, type: "draw2" };
    } else if (card.rank === "8") {
      skipSteps = 2; // skip the next player (in 2-player, that wraps — same player goes again)
    } else if (card.rank === "10") {
      newDirection = state.direction === 1 ? -1 : 1;
    } else if (isBlackJack(card)) {
      newPendingDraw = { count: (state.pendingDraw?.count ?? 0) + 5, type: "blackJack" };
    } else if (isRedJack(card)) {
      const remaining = (state.pendingDraw?.count ?? 0) - 5;
      newPendingDraw = remaining > 0 ? { count: remaining, type: "blackJack" } : null;
    }

    return {
      ...state,
      hands: newHands,
      discardPile: [...state.discardPile, card],
      currentPlayer: advance(state.currentPlayer, numPlayers, newDirection, skipSteps),
      activeSuit: newActiveSuit,
      direction: newDirection,
      pendingDraw: newPendingDraw,
      winner: null,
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
    direction: state.direction,
    pendingDraw: state.pendingDraw,
    winner: state.winner,
    myIndex: playerIndex,
  }),

  tagView: (view) => ({ type: "switch", view }),

  describeMove: (prev, next, payload, playerIndex) => {
    const parsed = zSwitchMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;
    if (move.type === "draw") {
      const n = prev.pendingDraw?.count ?? 1;
      return n === 1 ? " drew a card" : ` drew ${n} cards`;
    }
    const card = prev.hands[playerIndex]?.[move.handIndex];
    if (!card) return " played a card";
    const cardStr = `${card.rank} of ${card.suit}`;
    const base =
      card.rank === "A" && move.declaredSuit
        ? ` played ${cardStr} and declared ${move.declaredSuit}`
        : ` played ${cardStr}`;
    if (next.winner !== null) return `${base} and won the game.`;
    const numPlayers = prev.hands.length;
    return base + switchPlayEffectChatSuffix(prev, next, card, numPlayers);
  },
};

/** Extra move-log text after a Switch card is played. */
function switchPlayEffectChatSuffix(
  prev: SwitchState,
  next: SwitchState,
  played: PlayingCard,
  numPlayers: number,
): string {
  if (played.rank === "2") {
    const c = next.pendingDraw?.count ?? 0;
    return c > 0 ? `. Next player must draw ${c} cards or play a 2.` : "";
  }
  if (played.rank === "8") {
    return numPlayers === 2
      ? ". Other player skips — same player plays again."
      : ". Next player is skipped.";
  }
  if (played.rank === "10" && next.direction !== prev.direction) {
    return `. Turn order is now ${next.direction === 1 ? "clockwise" : "counter-clockwise"}.`;
  }
  if (isBlackJack(played)) {
    const c = next.pendingDraw?.count ?? 0;
    return c > 0 ? `. Next player must draw ${c} cards or counter with a Jack.` : "";
  }
  if (isRedJack(played) && prev.pendingDraw?.type === "blackJack") {
    return next.pendingDraw === null
      ? ". Black Jack penalty cancelled."
      : `. Black Jack penalty reduced to ${next.pendingDraw.count} cards.`;
  }
  return "";
}

export const switchGameService = new GameService<SwitchState, SwitchView>(switchLogic);
