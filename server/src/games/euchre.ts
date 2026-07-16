import { GameService } from "./gameServiceManager.ts";
import type {
  CardSuit,
  EuchreOptions,
  EuchreState,
  EuchreView,
  PlayingCard,
} from "@shufflr/shared";
import {
  euchreDefaultOptions,
  gamePlayerLimits,
  zEuchreMove,
  zEuchreOptions,
} from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import { shuffle, removeCardsByIndices } from "./cardGameLogic.ts";

const EUCHRE_RANKS = ["9", "10", "J", "Q", "K", "A"] as const;
const EUCHRE_SUITS: CardSuit[] = ["clubs", "diamonds", "hearts", "spades"];

function buildEuchreDeck(): PlayingCard[] {
  const cards: PlayingCard[] = [];
  for (const suit of EUCHRE_SUITS) {
    for (const rank of EUCHRE_RANKS) {
      cards.push({ suit, rank });
    }
  }
  return shuffle(cards);
}

function dealRound(dealer: number): { hands: PlayingCard[][]; upCard: PlayingCard } {
  const deck = buildEuchreDeck();
  const hands: PlayingCard[][] = [[], [], [], []];
  for (let i = 0; i < 20; i++) {
    hands[i % 4].push(deck[i]);
  }
  return { hands, upCard: deck[20] };
}

export function playerTeam(playerIndex: number): 0 | 1 {
  return playerIndex % 2 === 0 ? 0 : 1;
}

/** The Jack of the same-color suit as trump — the "left bower". */
function leftBowerSuit(trump: CardSuit): CardSuit {
  if (trump === "hearts") return "diamonds";
  if (trump === "diamonds") return "hearts";
  if (trump === "spades") return "clubs";
  return "spades"; // clubs → spades
}

/**
 * The suit a card effectively belongs to for Euchre purposes.
 * The left bower (J of the same-color suit as trump) counts as trump.
 */
export function effectiveSuit(card: PlayingCard, trump: CardSuit): CardSuit {
  if (card.rank === "J" && card.suit === leftBowerSuit(trump)) return trump;
  return card.suit;
}

/**
 * Numeric strength of a card in a trick.
 * Trump > led suit > off-suit (strength -1 = cannot win).
 */
function cardStrength(card: PlayingCard, trump: CardSuit, ledSuit: CardSuit): number {
  const eff = effectiveSuit(card, trump);
  if (eff === trump) {
    if (card.rank === "J") {
      return card.suit === trump ? 107 : 106; // right bower > left bower
    }
    const ranks = ["9", "10", "Q", "K", "A"];
    return 100 + ranks.indexOf(card.rank);
  }
  if (eff === ledSuit) {
    const ranks = ["9", "10", "J", "Q", "K", "A"];
    return ranks.indexOf(card.rank);
  }
  return -1; // off-suit; cannot win the trick
}

function trickWinner(
  currentTrick: (PlayingCard | null)[],
  trickLeader: number,
  trump: CardSuit,
  ledSuit: CardSuit,
): number {
  let best = trickLeader;
  let bestStr = cardStrength(currentTrick[trickLeader]!, trump, ledSuit);
  for (let i = 0; i < 4; i++) {
    if (i === trickLeader) continue;
    const card = currentTrick[i];
    if (!card) continue;
    const str = cardStrength(card, trump, ledSuit);
    if (str > bestStr) {
      best = i;
      bestStr = str;
    }
  }
  return best;
}

function canFollowSuit(hand: PlayingCard[], ledSuit: CardSuit, trump: CardSuit): boolean {
  return hand.some((c) => effectiveSuit(c, trump) === ledSuit);
}

/** Returns true if playing `card` from `hand` is legal given the led suit. */
function isValidCardPlay(
  card: PlayingCard,
  hand: PlayingCard[],
  ledSuit: CardSuit | null,
  trump: CardSuit,
): boolean {
  if (ledSuit === null) return true; // first card of trick — anything goes
  if (canFollowSuit(hand, ledSuit, trump)) {
    return effectiveSuit(card, trump) === ledSuit;
  }
  return true; // cannot follow suit — any card is legal
}

/** Returns the resolved options, falling back to defaults if absent. */
function getEuchreOptions(state: EuchreState): EuchreOptions {
  return state.options ?? euchreDefaultOptions;
}

function startNewRound(
  state: EuchreState,
  newScores: [number, number],
  newDealer: number,
): EuchreState {
  const { hands, upCard } = dealRound(newDealer);
  return {
    phase: "bidding1",
    hands,
    scores: newScores,
    dealer: newDealer,
    currentPlayer: (newDealer + 1) % 4,
    upCard,
    trumpSuit: null,
    callerTeam: null,
    trickLeader: (newDealer + 1) % 4,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0],
    passCount: 0,
    options: state.options,
  };
}

function scoreRound(state: EuchreState): EuchreState {
  const callerTeam = state.callerTeam!;
  const callerTricks = state.tricksWon[callerTeam];
  const newScores: [number, number] = [state.scores[0], state.scores[1]];

  if (callerTricks >= 3) {
    // Called trump and won
    newScores[callerTeam] += callerTricks === 5 ? 2 : 1; // march = 2 pts, otherwise 1
  } else {
    // Euchred — defending team gets 2 points
    newScores[(1 - callerTeam) as 0 | 1] += 2;
  }

  if (newScores[0] >= 10 || newScores[1] >= 10) {
    return { ...state, scores: newScores, phase: "finished" };
  }

  return startNewRound(state, newScores, (state.dealer + 1) % 4);
}

function handleBidding1(
  state: EuchreState,
  payload: unknown,
  playerIndex: number,
): EuchreState | null {
  const parsed = zEuchreMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;

  if (move.type === "orderUp") {
    if (!state.upCard) return null;
    const newHands = [...state.hands];
    newHands[state.dealer] = [...state.hands[state.dealer], state.upCard];
    return {
      ...state,
      hands: newHands,
      trumpSuit: state.upCard.suit,
      callerTeam: playerTeam(playerIndex),
      phase: "discarding",
      currentPlayer: state.dealer,
      passCount: 0,
    };
  }

  if (move.type === "pass") {
    const newPassCount = state.passCount + 1;
    if (newPassCount === 4) {
      return { ...state, phase: "bidding2", currentPlayer: (state.dealer + 1) % 4, passCount: 0 };
    }
    return { ...state, currentPlayer: (playerIndex + 1) % 4, passCount: newPassCount };
  }

  return null;
}

function handleDiscarding(
  state: EuchreState,
  payload: unknown,
  playerIndex: number,
): EuchreState | null {
  const parsed = zEuchreMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "discard") return null;

  const hand = state.hands[playerIndex];
  const removed = removeCardsByIndices(hand, [move.handIndex]);
  if (!removed) return null;

  const newHands = [...state.hands];
  newHands[playerIndex] = removed.nextHand;
  const firstPlayer = (state.dealer + 1) % 4;

  return {
    ...state,
    hands: newHands,
    phase: "playing",
    currentPlayer: firstPlayer,
    trickLeader: firstPlayer,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0],
  };
}

function handleBidding2(
  state: EuchreState,
  payload: unknown,
  playerIndex: number,
): EuchreState | null {
  const parsed = zEuchreMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;

  if (move.type === "callSuit") {
    if (state.upCard && move.suit === state.upCard.suit) return null; // cannot call turned-down suit
    const firstPlayer = (state.dealer + 1) % 4;
    return {
      ...state,
      trumpSuit: move.suit,
      callerTeam: playerTeam(playerIndex),
      phase: "playing",
      currentPlayer: firstPlayer,
      trickLeader: firstPlayer,
      currentTrick: [null, null, null, null],
      ledSuit: null,
      tricksWon: [0, 0],
      passCount: 0,
    };
  }

  if (move.type === "pass") {
    const opts = getEuchreOptions(state);
    if (playerIndex === state.dealer && !opts.noStickTheDealer) return null; // stick the dealer
    const newPassCount = state.passCount + 1;
    if (newPassCount === 4) {
      // All four players passed in round 2 — re-deal (noStickTheDealer rule)
      return startNewRound(state, state.scores, (state.dealer + 1) % 4);
    }
    return { ...state, currentPlayer: (playerIndex + 1) % 4, passCount: newPassCount };
  }

  return null;
}

function handlePlaying(
  state: EuchreState,
  payload: unknown,
  playerIndex: number,
): EuchreState | null {
  const parsed = zEuchreMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "playCard") return null;
  if (!state.trumpSuit) return null;

  const hand = state.hands[playerIndex];
  const removed = removeCardsByIndices(hand, [move.handIndex]);
  if (!removed) return null;
  const playedCard = removed.cards[0];
  if (!playedCard) return null;

  // Validate must-follow-suit against the original hand
  if (!isValidCardPlay(playedCard, hand, state.ledSuit, state.trumpSuit)) return null;

  const newTrick = [...state.currentTrick] as (PlayingCard | null)[];
  newTrick[playerIndex] = playedCard;

  const newHands = [...state.hands];
  newHands[playerIndex] = removed.nextHand;

  // Set led suit from first card of trick
  const newLedSuit = state.ledSuit ?? effectiveSuit(playedCard, state.trumpSuit);

  const playedCount = newTrick.filter((c) => c !== null).length;

  if (playedCount < 4) {
    return {
      ...state,
      hands: newHands,
      currentTrick: newTrick,
      ledSuit: newLedSuit,
      currentPlayer: (playerIndex + 1) % 4,
    };
  }

  // All 4 have played — resolve the trick
  const winner = trickWinner(newTrick, state.trickLeader, state.trumpSuit, newLedSuit);
  const newTricksWon: [number, number] = [state.tricksWon[0], state.tricksWon[1]];
  newTricksWon[playerTeam(winner)]++;

  const totalTricks = newTricksWon[0] + newTricksWon[1];
  if (totalTricks === 5) {
    return scoreRound({ ...state, hands: newHands, tricksWon: newTricksWon });
  }

  return {
    ...state,
    hands: newHands,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: newTricksWon,
    trickLeader: winner,
    currentPlayer: winner,
  };
}

export const euchreLogic: GameLogic<EuchreState, EuchreView> = {
  minPlayers: gamePlayerLimits.euchre.min,
  maxPlayers: gamePlayerLimits.euchre.max,

  start: (numPlayers, rawOptions) => {
    const parsed = zEuchreOptions.safeParse(rawOptions);
    const options: EuchreOptions = parsed.success ? parsed.data : euchreDefaultOptions;
    const rawDealer = options.initialDealer;
    const dealer =
      rawDealer === "random"
        ? Math.floor(Math.random() * numPlayers)
        : typeof rawDealer === "number"
          ? Math.max(0, Math.min(numPlayers - 1, rawDealer))
          : 0;
    const { hands, upCard } = dealRound(dealer);
    return {
      phase: "bidding1",
      hands,
      scores: [0, 0],
      dealer,
      currentPlayer: (dealer + 1) % 4,
      upCard,
      trumpSuit: null,
      callerTeam: null,
      trickLeader: (dealer + 1) % 4,
      currentTrick: [null, null, null, null],
      ledSuit: null,
      tricksWon: [0, 0],
      passCount: 0,
      options,
    };
  },

  update: (state, payload, playerIndex) => {
    if (playerIndex !== state.currentPlayer) return null;
    if (state.phase === "finished") return null;
    if (state.phase === "bidding1") return handleBidding1(state, payload, playerIndex);
    if (state.phase === "discarding") return handleDiscarding(state, payload, playerIndex);
    if (state.phase === "bidding2") return handleBidding2(state, payload, playerIndex);
    if (state.phase === "playing") return handlePlaying(state, payload, playerIndex);
    return null;
  },

  isDone: (state) => state.phase === "finished",

  viewAs: (state, playerIndex) => ({
    phase: state.phase,
    myHand: playerIndex >= 0 ? (state.hands[playerIndex] ?? []) : [],
    handCounts: state.hands.map((h) => h.length),
    myIndex: playerIndex,
    scores: state.scores,
    dealer: state.dealer,
    currentPlayer: state.currentPlayer,
    upCard: state.upCard,
    trumpSuit: state.trumpSuit,
    callerTeam: state.callerTeam,
    trickLeader: state.trickLeader,
    currentTrick: state.currentTrick,
    ledSuit: state.ledSuit,
    tricksWon: state.tricksWon,
    options: getEuchreOptions(state),
  }),

  tagView: (view) => ({ type: "euchre", view }),

  describeMove: (prev, _next, payload, playerIndex) => {
    const parsed = zEuchreMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;
    if (move.type === "pass") return " passed";
    if (move.type === "orderUp") return " ordered up";
    if (move.type === "callSuit") return ` called ${move.suit} as trump`;
    if (move.type === "discard") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card ? ` discarded the ${card.rank} of ${card.suit}` : " discarded a card";
    }
    if (move.type === "playCard") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card ? ` played the ${card.rank} of ${card.suit}` : " played a card";
    }
    return " made a move";
  },
};

export const euchreGameService = new GameService<EuchreState, EuchreView>(euchreLogic);
