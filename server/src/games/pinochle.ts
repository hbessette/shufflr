import { GameService } from "./gameServiceManager.ts";
import type {
  CardRank,
  PinochleState,
  PinochleView,
  PlayingCard,
  StandardCardSuit,
} from "@shufflr/shared";
import { STANDARD_SUITS, gamePlayerLimits, zPinochleMove } from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import { removeCardsByIndices, shuffle } from "./cardGameLogic.ts";

// ── Deck ──────────────────────────────────────────────────────────────────────

const PINOCHLE_RANKS: CardRank[] = ["9", "J", "Q", "K", "10", "A"];

/** Pinochle rank order weakest→strongest: 9 < J < Q < K < 10 < A */
const RANK_ORDER: CardRank[] = ["9", "J", "Q", "K", "10", "A"];

const counterRanks = new Set<CardRank>(["A", "10", "K"]);

function buildPinochleDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of STANDARD_SUITS) {
    for (const rank of PINOCHLE_RANKS) {
      deck.push({ suit, rank });
      deck.push({ suit, rank }); // two copies of each card
    }
  }
  return shuffle(deck);
}

function dealHands(): PlayingCard[][] {
  const deck = buildPinochleDeck();
  const hands: PlayingCard[][] = [[], [], [], []];
  for (let i = 0; i < 48; i++) {
    hands[i % 4].push(deck[i]);
  }
  return hands;
}

// ── Meld calculation ──────────────────────────────────────────────────────────

/** Counts occurrences of a specific rank+suit in a hand. */
function countCard(hand: PlayingCard[], rank: CardRank, suit: StandardCardSuit): number {
  return hand.filter((c) => c.rank === rank && c.suit === suit).length;
}

/**
 * Calculates total meld points for one player's hand given the trump suit.
 * Uses modern (smaller) scoring.
 */
export function calcMeld(hand: PlayingCard[], trump: StandardCardSuit): number {
  const cc = (rank: CardRank, suit: StandardCardSuit) => countCard(hand, rank, suit);
  let meld = 0;

  // ── Run (A-10-K-Q-J of trump) ────────────────────────────────────────────
  const numRuns = Math.min(
    cc("A", trump),
    cc("10", trump),
    cc("K", trump),
    cc("Q", trump),
    cc("J", trump),
  );
  meld += numRuns === 2 ? 150 : numRuns === 1 ? 15 : 0;

  // ── Royal marriages (K+Q of trump not consumed by a run) ─────────────────
  const extraTrumpMarriages = Math.max(
    0,
    Math.min(cc("K", trump) - numRuns, cc("Q", trump) - numRuns),
  );
  meld += extraTrumpMarriages * 4;

  // ── Common marriages (K+Q of each non-trump suit) ────────────────────────
  for (const suit of STANDARD_SUITS) {
    if (suit === trump) continue;
    meld += Math.min(cc("K", suit), cc("Q", suit)) * 2;
  }

  // ── Around melds ─────────────────────────────────────────────────────────
  const acesAround = Math.min(...STANDARD_SUITS.map((s) => cc("A", s)));
  meld += acesAround === 2 ? 100 : acesAround === 1 ? 10 : 0;

  const kingsAround = Math.min(...STANDARD_SUITS.map((s) => cc("K", s)));
  meld += kingsAround === 2 ? 80 : kingsAround === 1 ? 8 : 0;

  const queensAround = Math.min(...STANDARD_SUITS.map((s) => cc("Q", s)));
  meld += queensAround === 2 ? 60 : queensAround === 1 ? 6 : 0;

  const jacksAround = Math.min(...STANDARD_SUITS.map((s) => cc("J", s)));
  meld += jacksAround === 2 ? 40 : jacksAround === 1 ? 4 : 0;

  // ── Pinochle (J♦ + Q♠) ───────────────────────────────────────────────────
  const pinochles = Math.min(cc("J", "diamonds"), cc("Q", "spades"));
  meld += pinochles === 2 ? 30 : pinochles === 1 ? 4 : 0;

  // ── Nine of trump ─────────────────────────────────────────────────────────
  meld += cc("9", trump);

  return meld;
}

// ── Trick helpers ─────────────────────────────────────────────────────────────

/**
 * Card strength for trick resolution.
 * Trump cards score 100+rankVal; led-suit cards score rankVal; off-suit = -1.
 */
function cardStrength(
  card: PlayingCard,
  ledSuit: StandardCardSuit,
  trump: StandardCardSuit,
): number {
  const rv = RANK_ORDER.indexOf(card.rank);
  if (card.suit === trump) return 100 + rv;
  if (card.suit === ledSuit) return rv;
  return -1;
}

/**
 * Returns the hand indices the current player may legally play.
 * Implements pinochle must-follow → must-head → must-trump rules.
 */
export function getValidPlayIndices(
  hand: PlayingCard[],
  currentTrick: (PlayingCard | null)[],
  ledSuit: StandardCardSuit | null,
  trump: StandardCardSuit,
): number[] {
  if (ledSuit === null) {
    // Leading — any card is valid
    return hand.map((_, i) => i);
  }

  // Find the current best strength in the trick
  let bestStr = -1;
  for (const c of currentTrick) {
    if (!c) continue;
    const s = cardStrength(c, ledSuit, trump);
    if (s > bestStr) bestStr = s;
  }

  // Must follow led suit; among suit cards must head if possible
  const suitIdxs = hand.reduce<number[]>((a, c, i) => {
    if (c.suit === ledSuit) a.push(i);
    return a;
  }, []);
  if (suitIdxs.length > 0) {
    const heading = suitIdxs.filter((i) => cardStrength(hand[i], ledSuit, trump) > bestStr);
    return heading.length > 0 ? heading : suitIdxs;
  }

  // Can't follow — must play trump; must head in trump if possible
  const trumpIdxs = hand.reduce<number[]>((a, c, i) => {
    if (c.suit === trump) a.push(i);
    return a;
  }, []);
  if (trumpIdxs.length > 0) {
    const heading = trumpIdxs.filter((i) => cardStrength(hand[i], ledSuit, trump) > bestStr);
    return heading.length > 0 ? heading : trumpIdxs;
  }

  // Can't follow or trump — any card
  return hand.map((_, i) => i);
}

function trickWinner(
  trick: (PlayingCard | null)[],
  trickLeader: number,
  ledSuit: StandardCardSuit,
  trump: StandardCardSuit,
): number {
  let best = trickLeader;
  let bestStr = cardStrength(trick[trickLeader]!, ledSuit, trump);
  for (let i = 0; i < 4; i++) {
    if (i === trickLeader) continue;
    const c = trick[i];
    if (!c) continue;
    const s = cardStrength(c, ledSuit, trump);
    if (s > bestStr) {
      best = i;
      bestStr = s;
    }
  }
  return best;
}

// ── Bidding helpers ───────────────────────────────────────────────────────────

function nextBidder(from: number, hasPassed: boolean[]): number {
  let next = (from + 1) % 4;
  while (hasPassed[next]) {
    next = (next + 1) % 4;
  }
  return next;
}

// ── Round lifecycle ───────────────────────────────────────────────────────────

function startNewRound(scores: [number, number], newDealer: number): PinochleState {
  const firstPlayer = (newDealer + 1) % 4;
  return {
    phase: "bidding",
    hands: dealHands(),
    scores,
    dealer: newDealer,
    currentPlayer: firstPlayer,
    currentHighBid: 19, // minimum valid bid is 20
    highBidder: null,
    hasPassed: [false, false, false, false],
    trumpSuit: null,
    meldByPlayer: [0, 0, 0, 0],
    trickLeader: firstPlayer,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    countersWon: [0, 0],
    lastTrickWinner: null,
  };
}

function scoreRound(state: PinochleState): PinochleState {
  if (state.highBidder === null) return state; // invariant: always set before playing
  const declaringTeam = (state.highBidder % 2) as 0 | 1;
  const defendingTeam = (1 - declaringTeam) as 0 | 1;
  const bid = state.currentHighBid;

  const teamMeld: [number, number] = [
    (state.meldByPlayer[0] ?? 0) + (state.meldByPlayer[2] ?? 0),
    (state.meldByPlayer[1] ?? 0) + (state.meldByPlayer[3] ?? 0),
  ];

  // Add last-trick bonus
  const counters: [number, number] = [state.countersWon[0], state.countersWon[1]];
  if (state.lastTrickWinner !== null) {
    counters[state.lastTrickWinner % 2]++;
  }

  const newScores: [number, number] = [state.scores[0], state.scores[1]];

  // Defending team always scores meld + counters
  newScores[defendingTeam] += teamMeld[defendingTeam] + counters[defendingTeam];

  // Declaring team: must make bid and capture at least 1 counter
  const declTrickPts = counters[declaringTeam];
  const declTotal = teamMeld[declaringTeam] + declTrickPts;
  if (declTrickPts >= 1 && declTotal >= bid) {
    newScores[declaringTeam] += declTotal;
  } else {
    newScores[declaringTeam] -= bid;
  }

  // Check win condition
  if (newScores[0] >= 200 || newScores[1] >= 200) {
    if (newScores[0] === newScores[1]) {
      // Exact tie — play another round
      return startNewRound(newScores, (state.dealer + 1) % 4);
    }
    return { ...state, scores: newScores, phase: "finished" };
  }

  return startNewRound(newScores, (state.dealer + 1) % 4);
}

// ── Phase handlers ────────────────────────────────────────────────────────────

function handleBidding(
  state: PinochleState,
  payload: unknown,
  playerIndex: number,
): PinochleState | null {
  const parsed = zPinochleMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;

  if (move.type === "pass") {
    // Prevent the last non-passed player from passing (they must bid)
    const nonPassedCount = state.hasPassed.filter((b) => !b).length;
    if (nonPassedCount <= 1) return null;

    const newHasPassed = [...state.hasPassed];
    newHasPassed[playerIndex] = true;
    const passedCount = newHasPassed.filter(Boolean).length;

    if (passedCount === 3) {
      // The remaining player wins the bid
      const winnerIdx = newHasPassed.findIndex((b) => !b);
      const bidder = state.highBidder ?? winnerIdx;
      const finalBid = state.highBidder !== null ? state.currentHighBid : 20;
      return {
        ...state,
        hasPassed: newHasPassed,
        highBidder: bidder,
        currentHighBid: finalBid,
        phase: "declareTrump",
        currentPlayer: bidder,
      };
    }

    return {
      ...state,
      hasPassed: newHasPassed,
      currentPlayer: nextBidder(playerIndex, newHasPassed),
    };
  }

  if (move.type === "bid") {
    if (move.amount <= state.currentHighBid) return null;

    // If all other players have already passed, I win immediately
    const othersActive = state.hasPassed.filter((b, i) => !b && i !== playerIndex).length;

    if (othersActive === 0) {
      return {
        ...state,
        highBidder: playerIndex,
        currentHighBid: move.amount,
        phase: "declareTrump",
        currentPlayer: playerIndex,
      };
    }

    return {
      ...state,
      highBidder: playerIndex,
      currentHighBid: move.amount,
      currentPlayer: nextBidder(playerIndex, state.hasPassed),
    };
  }

  return null;
}

function handleDeclareTrump(state: PinochleState, payload: unknown): PinochleState | null {
  const parsed = zPinochleMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "declareTrump") return null;
  if (state.highBidder === null) return null;

  const trump = move.suit;
  const meldByPlayer = state.hands.map((hand) => calcMeld(hand, trump));

  return {
    ...state,
    trumpSuit: trump,
    meldByPlayer,
    phase: "playing",
    currentPlayer: state.highBidder,
    trickLeader: state.highBidder,
  };
}

function handlePlaying(
  state: PinochleState,
  payload: unknown,
  playerIndex: number,
): PinochleState | null {
  const parsed = zPinochleMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "playCard") return null;
  if (state.trumpSuit === null) return null;

  const hand = state.hands[playerIndex];
  const removed = removeCardsByIndices(hand, [move.handIndex]);
  if (!removed) return null;
  const playedCard = removed.cards[0];

  const trump = state.trumpSuit;
  const validIdxs = getValidPlayIndices(hand, state.currentTrick, state.ledSuit, trump);
  if (!validIdxs.includes(move.handIndex)) return null;

  const newTrick = [...state.currentTrick] as (PlayingCard | null)[];
  newTrick[playerIndex] = playedCard;

  const newHands = [...state.hands];
  newHands[playerIndex] = removed.nextHand;

  const newLedSuit: StandardCardSuit = state.ledSuit ?? (playedCard.suit as StandardCardSuit);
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

  // Trick complete — determine winner and count counters
  const winner = trickWinner(newTrick, state.trickLeader, newLedSuit, trump);
  const newTricksWon = [...state.tricksWon];
  newTricksWon[winner]++;

  const trickCounters = newTrick.filter((c) => c && counterRanks.has(c.rank)).length;
  const winnerTeam = winner % 2;
  const newCountersWon: [number, number] = [state.countersWon[0], state.countersWon[1]];
  newCountersWon[winnerTeam] += trickCounters;

  const totalTricks = newTricksWon.reduce((a, b) => a + b, 0);

  if (totalTricks === 12) {
    return scoreRound({
      ...state,
      hands: newHands,
      currentTrick: newTrick,
      tricksWon: newTricksWon,
      countersWon: newCountersWon,
      lastTrickWinner: winner,
    });
  }

  return {
    ...state,
    hands: newHands,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: newTricksWon,
    trickLeader: winner,
    currentPlayer: winner,
    countersWon: newCountersWon,
  };
}

// ── Game logic export ─────────────────────────────────────────────────────────

export const pinochleLogic: GameLogic<PinochleState, PinochleView> = {
  minPlayers: gamePlayerLimits.pinochle.min,
  maxPlayers: gamePlayerLimits.pinochle.max,

  start: (_numPlayers) => startNewRound([0, 0], 0),

  update: (state, payload, playerIndex) => {
    if (playerIndex !== state.currentPlayer) return null;
    if (state.phase === "finished") return null;
    if (state.phase === "bidding") return handleBidding(state, payload, playerIndex);
    if (state.phase === "declareTrump") return handleDeclareTrump(state, payload);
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
    currentHighBid: state.currentHighBid,
    highBidder: state.highBidder,
    hasPassed: state.hasPassed,
    trumpSuit: state.trumpSuit,
    meldByPlayer: state.meldByPlayer,
    trickLeader: state.trickLeader,
    currentTrick: state.currentTrick,
    ledSuit: state.ledSuit,
    tricksWon: state.tricksWon,
    countersWon: state.countersWon,
  }),

  tagView: (view) => ({ type: "pinochle", view }),

  describeMove: (prev, _next, payload, playerIndex) => {
    const parsed = zPinochleMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;
    if (move.type === "bid") return ` bid ${move.amount}`;
    if (move.type === "pass") return " passed";
    if (move.type === "declareTrump") return ` declared ${move.suit} as trump`;
    if (move.type === "playCard") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card ? ` played the ${card.rank} of ${card.suit}` : " played a card";
    }
    return " made a move";
  },
};

export const pinochleGameService = new GameService<PinochleState, PinochleView>(pinochleLogic);
