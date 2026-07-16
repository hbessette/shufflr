import { GameService } from "./gameServiceManager.ts";
import type { SpadesState, SpadesView, PlayingCard, StandardCardSuit } from "@shufflr/shared";
import { gamePlayerLimits, zSpadesMove } from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import { buildDeck, removeCardsByIndices } from "./cardGameLogic.ts";

function dealHands(): PlayingCard[][] {
  const deck = buildDeck();
  const hands: PlayingCard[][] = [[], [], [], []];
  for (let i = 0; i < 52; i++) {
    hands[i % 4].push(deck[i]);
  }
  return hands;
}

/** True if the player may legally lead spades (broken or only spades remain). */
function canLeadSpades(hand: PlayingCard[], spadesBroken: boolean): boolean {
  if (spadesBroken) return true;
  return hand.every((c) => c.suit === "spades");
}

/** True if playing `card` from `hand` is legal given the current trick state. */
function isValidPlay(
  card: PlayingCard,
  hand: PlayingCard[],
  ledSuit: StandardCardSuit | null,
  spadesBroken: boolean,
): boolean {
  if (ledSuit !== null) {
    // Must follow suit if possible
    if (hand.some((c) => c.suit === ledSuit)) {
      return card.suit === ledSuit;
    }
    return true; // Cannot follow suit — any card is legal
  }
  // Leading: cannot lead spades unless broken or holding only spades
  if (card.suit === "spades" && !canLeadSpades(hand, spadesBroken)) {
    return false;
  }
  return true;
}

/**
 * Numeric strength for trick evaluation.
 * Spades always beat non-spades; within a suit, rank determines winner.
 */
function cardStrength(card: PlayingCard, ledSuit: StandardCardSuit): number {
  const rankOrder = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const rankVal = rankOrder.indexOf(card.rank);
  if (card.suit === "spades") return 100 + rankVal;
  if (card.suit === ledSuit) return rankVal;
  return -1; // off-suit, cannot win the trick
}

function trickWinner(
  trick: (PlayingCard | null)[],
  trickLeader: number,
  ledSuit: StandardCardSuit,
): number {
  let best = trickLeader;
  let bestStr = cardStrength(trick[trickLeader]!, ledSuit);
  for (let i = 0; i < 4; i++) {
    if (i === trickLeader) continue;
    const card = trick[i];
    if (!card) continue;
    const str = cardStrength(card, ledSuit);
    if (str > bestStr) {
      best = i;
      bestStr = str;
    }
  }
  return best;
}

function startNewRound(
  scores: [number, number],
  bags: [number, number],
  newDealer: number,
): SpadesState {
  const firstPlayer = (newDealer + 1) % 4;
  return {
    phase: "bidding",
    hands: dealHands(),
    scores,
    bags,
    dealer: newDealer,
    currentPlayer: firstPlayer,
    bids: [null, null, null, null],
    trickLeader: firstPlayer,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    spadesBroken: false,
  };
}

function scoreRound(state: SpadesState): SpadesState {
  const bids = state.bids as number[];
  const scores: [number, number] = [state.scores[0], state.scores[1]];
  const bags: [number, number] = [state.bags[0], state.bags[1]];

  for (const team of [0, 1] as const) {
    // Team 0 = players 0 & 2, Team 1 = players 1 & 3
    const pA = team;
    const pB = team + 2;

    const bidA = bids[pA];
    const bidB = bids[pB];
    const tricksA = state.tricksWon[pA];
    const tricksB = state.tricksWon[pB];
    const teamTricks = tricksA + tricksB;

    let nilBonus = 0;
    let teamBid = 0;

    // Nil bid (0): +100 if player takes 0 tricks, -100 if they take any
    if (bidA === 0) {
      nilBonus += tricksA === 0 ? 100 : -100;
    } else {
      teamBid += bidA;
    }

    if (bidB === 0) {
      nilBonus += tricksB === 0 ? 100 : -100;
    } else {
      teamBid += bidB;
    }

    scores[team] += nilBonus;

    if (teamBid > 0) {
      if (teamTricks >= teamBid) {
        const overtricks = teamTricks - teamBid;
        scores[team] += 10 * teamBid + overtricks;
        // Bag penalty: every 10 accumulated bags costs 100 points
        const bagsBefore = bags[team];
        bags[team] += overtricks;
        const penaltiesBefore = Math.floor(bagsBefore / 10);
        const penaltiesAfter = Math.floor(bags[team] / 10);
        scores[team] -= (penaltiesAfter - penaltiesBefore) * 100;
      } else {
        // Failed to make bid
        scores[team] -= 10 * teamBid;
      }
    }
  }

  // First team to reach 200+ wins; if both reach 200 simultaneously and tie, keep playing
  const team0Over = scores[0] >= 200;
  const team1Over = scores[1] >= 200;
  if (team0Over || team1Over) {
    if (team0Over && team1Over && scores[0] === scores[1]) {
      // Exact tie at 200+ — play another round
      return startNewRound(scores, bags, (state.dealer + 1) % 4);
    }
    return { ...state, scores, bags, phase: "finished" };
  }

  return startNewRound(scores, bags, (state.dealer + 1) % 4);
}

function handleBidding(
  state: SpadesState,
  payload: unknown,
  playerIndex: number,
): SpadesState | null {
  const parsed = zSpadesMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "bid") return null;

  const newBids = [...state.bids];
  newBids[playerIndex] = move.amount;

  if (newBids.every((b) => b !== null)) {
    // All players have bid — start playing from the player to dealer's left
    const firstPlayer = (state.dealer + 1) % 4;
    return {
      ...state,
      bids: newBids,
      phase: "playing",
      currentPlayer: firstPlayer,
      trickLeader: firstPlayer,
    };
  }

  return {
    ...state,
    bids: newBids,
    currentPlayer: (playerIndex + 1) % 4,
  };
}

function handlePlaying(
  state: SpadesState,
  payload: unknown,
  playerIndex: number,
): SpadesState | null {
  const parsed = zSpadesMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "playCard") return null;

  const hand = state.hands[playerIndex];
  const removed = removeCardsByIndices(hand, [move.handIndex]);
  if (!removed) return null;
  const playedCard = removed.cards[0];
  if (!playedCard) return null;

  if (!isValidPlay(playedCard, hand, state.ledSuit, state.spadesBroken)) return null;

  const newTrick = [...state.currentTrick] as (PlayingCard | null)[];
  newTrick[playerIndex] = playedCard;

  const newHands = [...state.hands];
  newHands[playerIndex] = removed.nextHand;

  // First card of the trick establishes led suit
  const newLedSuit: StandardCardSuit = state.ledSuit ?? (playedCard.suit as StandardCardSuit);
  // Spades are broken any time a spade is played
  const newSpadesBroken = state.spadesBroken || playedCard.suit === "spades";

  const playedCount = newTrick.filter((c) => c !== null).length;

  if (playedCount < 4) {
    return {
      ...state,
      hands: newHands,
      currentTrick: newTrick,
      ledSuit: newLedSuit,
      spadesBroken: newSpadesBroken,
      currentPlayer: (playerIndex + 1) % 4,
    };
  }

  // All 4 players have played — resolve the trick
  const winner = trickWinner(newTrick, state.trickLeader, newLedSuit);
  const newTricksWon = [...state.tricksWon];
  newTricksWon[winner]++;

  const totalTricks = newTricksWon.reduce((a, b) => a + b, 0);
  if (totalTricks === 13) {
    // Round over — score and start next round (or finish)
    return scoreRound({
      ...state,
      hands: newHands,
      spadesBroken: newSpadesBroken,
      tricksWon: newTricksWon,
    });
  }

  return {
    ...state,
    hands: newHands,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    spadesBroken: newSpadesBroken,
    tricksWon: newTricksWon,
    trickLeader: winner,
    currentPlayer: winner,
  };
}

export const spadesLogic: GameLogic<SpadesState, SpadesView> = {
  minPlayers: gamePlayerLimits.spades.min,
  maxPlayers: gamePlayerLimits.spades.max,

  start: (_numPlayers) => startNewRound([0, 0], [0, 0], 0),

  update: (state, payload, playerIndex) => {
    if (playerIndex !== state.currentPlayer) return null;
    if (state.phase === "finished") return null;
    if (state.phase === "bidding") return handleBidding(state, payload, playerIndex);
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
    bags: state.bags,
    dealer: state.dealer,
    currentPlayer: state.currentPlayer,
    bids: state.bids,
    trickLeader: state.trickLeader,
    currentTrick: state.currentTrick,
    ledSuit: state.ledSuit,
    tricksWon: state.tricksWon,
    spadesBroken: state.spadesBroken,
  }),

  tagView: (view) => ({ type: "spades", view }),

  describeMove: (prev, _next, payload, playerIndex) => {
    const parsed = zSpadesMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;
    if (move.type === "bid") {
      return move.amount === 0 ? " bid Nil" : ` bid ${move.amount}`;
    }
    if (move.type === "playCard") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card ? ` played the ${card.rank} of ${card.suit}` : " played a card";
    }
    return " made a move";
  },
};

export const spadesGameService = new GameService<SpadesState, SpadesView>(spadesLogic);
