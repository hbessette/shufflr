import { GameService } from "./gameServiceManager.ts";
import type {
  GinRummyOptions,
  GinRummyRoundResult,
  GinRummyState,
  GinRummyView,
  PlayingCard,
} from "@shufflr/shared";
import { gamePlayerLimits, zGinRummyMove, zGinRummyOptions } from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import { buildDeck, drawTopCard, shuffle } from "./cardGameLogic.ts";

// Ace is low in gin rummy: A-2-3 is valid, Q-K-A is not
const GIN_RANK_ORDER = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

// ── Card value helpers ─────────────────────────────────────────────────────────

export function cardValue(card: PlayingCard): number {
  if (card.rank === "A") return 1;
  if (card.rank === "J" || card.rank === "Q" || card.rank === "K") return 10;
  return parseInt(card.rank as string);
}

export function deadwoodValue(cards: PlayingCard[]): number {
  return cards.reduce((sum, c) => sum + cardValue(c), 0);
}

// ── Meld detection ─────────────────────────────────────────────────────────────

/**
 * Finds the meld arrangement that minimises deadwood for the given hand.
 * Uses index-based backtracking over all valid set/run candidate groups.
 */
export function findBestMelds(hand: PlayingCard[]): {
  melds: PlayingCard[][];
  deadwood: PlayingCard[];
} {
  if (hand.length === 0) return { melds: [], deadwood: [] };

  const candidates: number[][] = [];

  // Sets: 3 or 4 cards of the same rank
  const byRank = new Map<string, number[]>();
  hand.forEach((c, i) => {
    const arr = byRank.get(c.rank) ?? [];
    byRank.set(c.rank, [...arr, i]);
  });
  for (const idxs of byRank.values()) {
    if (idxs.length === 3) {
      candidates.push([...idxs]);
    } else if (idxs.length >= 4) {
      candidates.push(idxs.slice(0, 4));
      for (let skip = 0; skip < 4; skip++) {
        candidates.push(idxs.filter((_, j) => j !== skip));
      }
    }
  }

  // Runs: 3+ consecutive cards of the same suit (ace is low)
  const bySuit = new Map<string, number[]>();
  hand.forEach((c, i) => {
    const arr = bySuit.get(c.suit) ?? [];
    bySuit.set(c.suit, [...arr, i]);
  });
  for (const idxs of bySuit.values()) {
    if (idxs.length < 3) continue;
    const sorted = [...idxs].sort(
      (a, b) => GIN_RANK_ORDER.indexOf(hand[a].rank) - GIN_RANK_ORDER.indexOf(hand[b].rank),
    );
    // Walk maximal runs, emit all sub-runs of length ≥ 3
    let runStart = 0;
    for (let i = 1; i <= sorted.length; i++) {
      const isBreak =
        i === sorted.length ||
        GIN_RANK_ORDER.indexOf(hand[sorted[i]].rank) !==
          GIN_RANK_ORDER.indexOf(hand[sorted[i - 1]].rank) + 1;
      if (isBreak) {
        const maxRun = sorted.slice(runStart, i);
        if (maxRun.length >= 3) {
          for (let len = 3; len <= maxRun.length; len++) {
            for (let s = 0; s <= maxRun.length - len; s++) {
              candidates.push(maxRun.slice(s, s + len));
            }
          }
        }
        runStart = i;
      }
    }
  }

  let bestDW = hand.reduce((sum, c) => sum + cardValue(c), 0);
  let bestMeldIdxSets: number[][] = [];

  function backtrack(usedSet: Set<number>, currentMelds: number[][], fromCandIdx: number) {
    let dw = 0;
    for (let i = 0; i < hand.length; i++) {
      if (!usedSet.has(i)) dw += cardValue(hand[i]);
    }
    if (dw < bestDW) {
      bestDW = dw;
      bestMeldIdxSets = currentMelds.map((m) => [...m]);
    }
    if (dw === 0) return;
    for (let ci = fromCandIdx; ci < candidates.length; ci++) {
      const cand = candidates[ci];
      if (cand.every((i) => !usedSet.has(i))) {
        backtrack(new Set([...usedSet, ...cand]), [...currentMelds, cand], ci + 1);
      }
    }
  }

  backtrack(new Set(), [], 0);

  const usedInMelds = new Set(bestMeldIdxSets.flat());
  return {
    melds: bestMeldIdxSets.map((meld) => meld.map((i) => hand[i])),
    deadwood: hand.filter((_, i) => !usedInMelds.has(i)),
  };
}

// ── Layoff ─────────────────────────────────────────────────────────────────────

function canExtendMeld(meld: PlayingCard[], card: PlayingCard): boolean {
  const isSet = meld.every((c) => c.rank === meld[0].rank);
  if (isSet) {
    if (card.rank !== meld[0].rank || meld.length >= 4) return false;
    return !meld.some((c) => c.suit === card.suit);
  }
  // Run
  const sorted = [...meld].sort(
    (a, b) => GIN_RANK_ORDER.indexOf(a.rank) - GIN_RANK_ORDER.indexOf(b.rank),
  );
  if (card.suit !== sorted[0].suit) return false;
  const minIdx = GIN_RANK_ORDER.indexOf(sorted[0].rank);
  const maxIdx = GIN_RANK_ORDER.indexOf(sorted[sorted.length - 1].rank);
  const cardIdx = GIN_RANK_ORDER.indexOf(card.rank);
  return cardIdx === minIdx - 1 || cardIdx === maxIdx + 1;
}

/** Greedily lays off opponent deadwood onto knocker melds until no more cards fit. */
function autoLayoff(
  deadwood: PlayingCard[],
  knockerMelds: PlayingCard[][],
): { finalDeadwood: PlayingCard[]; layoffs: PlayingCard[] } {
  const currentMelds = knockerMelds.map((m) => [...m]);
  let remaining = [...deadwood];
  const layoffs: PlayingCard[] = [];

  let changed = true;
  while (changed) {
    changed = false;
    for (let mi = 0; mi < currentMelds.length; mi++) {
      for (let ci = 0; ci < remaining.length; ci++) {
        if (canExtendMeld(currentMelds[mi], remaining[ci])) {
          layoffs.push(remaining[ci]);
          currentMelds[mi] = [...currentMelds[mi], remaining[ci]];
          remaining = remaining.filter((_, j) => j !== ci);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }

  return { finalDeadwood: remaining, layoffs };
}

// ── Round lifecycle ────────────────────────────────────────────────────────────

function dealNewRound(
  scores: [number, number],
  dealer: number,
  lastRoundResult: GinRummyRoundResult | null,
): GinRummyState {
  const deck = buildDeck();
  const hand0 = deck.slice(0, 10);
  const hand1 = deck.slice(10, 20);
  const discardTop = deck[20];
  const drawPile = deck.slice(21);
  const nonDealer = 1 - dealer;
  return {
    phase: "draw",
    hands: [hand0, hand1],
    drawPile,
    discardPile: [discardTop],
    currentPlayer: nonDealer,
    scores,
    dealer,
    drewFromDiscard: false,
    lastRoundResult,
  };
}

function scoreAndAdvance(
  state: GinRummyState,
  knockerIdx: number,
  handAfterDiscard: PlayingCard[],
): GinRummyState {
  const opponentIdx = 1 - knockerIdx;
  const opponentHand = state.hands[opponentIdx];

  const { melds: knockerMelds, deadwood: knockerDeadwood } = findBestMelds(handAfterDiscard);
  const knockerDWValue = deadwoodValue(knockerDeadwood);
  const isGin = knockerDWValue === 0;

  const { melds: oppMelds, deadwood: oppInitialDeadwood } = findBestMelds(opponentHand);

  let opponentLayoffs: PlayingCard[] = [];
  let opponentFinalDeadwood = oppInitialDeadwood;

  if (!isGin) {
    const result = autoLayoff(oppInitialDeadwood, knockerMelds);
    opponentLayoffs = result.layoffs;
    opponentFinalDeadwood = result.finalDeadwood;
  }

  const oppDWValue = deadwoodValue(opponentFinalDeadwood);

  let roundWinner: number;
  let pointsScored: number;

  if (isGin) {
    roundWinner = knockerIdx;
    pointsScored = 20 + oppDWValue;
  } else if (knockerDWValue < oppDWValue) {
    roundWinner = knockerIdx;
    pointsScored = oppDWValue - knockerDWValue;
  } else {
    // Undercut: opponent's deadwood ≤ knocker's
    roundWinner = opponentIdx;
    pointsScored = 10 + (knockerDWValue - oppDWValue);
  }

  const newScores: [number, number] = [state.scores[0], state.scores[1]];
  newScores[roundWinner] += pointsScored;

  const roundResult: GinRummyRoundResult = {
    knocker: knockerIdx,
    isGin,
    knockerMelds,
    knockerDeadwood,
    opponentMelds: oppMelds,
    opponentLayoffs,
    opponentDeadwood: opponentFinalDeadwood,
    knockerDeadwoodValue: knockerDWValue,
    opponentDeadwoodValue: oppDWValue,
    pointsScored,
    roundWinner,
  };

  if (newScores[0] >= 100 || newScores[1] >= 100) {
    return { ...state, scores: newScores, phase: "finished", lastRoundResult: roundResult };
  }

  return dealNewRound(newScores, (state.dealer + 1) % 2, roundResult);
}

// ── Phase handlers ─────────────────────────────────────────────────────────────

function handleDraw(state: GinRummyState, payload: unknown): GinRummyState | null {
  const parsed = zGinRummyMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "drawStock" && move.type !== "drawDiscard") return null;

  if (move.type === "drawDiscard") {
    const top = state.discardPile[state.discardPile.length - 1];
    if (!top) return null;
    return {
      ...state,
      hands: state.hands.map((h, i) => (i === state.currentPlayer ? [...h, top] : h)),
      discardPile: state.discardPile.slice(0, -1),
      phase: "discard",
      drewFromDiscard: true,
    };
  }

  // drawStock — reshuffle discard (keeping top) if stock is empty
  let drawPile = state.drawPile;
  let discardPile = state.discardPile;
  if (drawPile.length === 0) {
    if (discardPile.length <= 1) return null; // truly no cards left
    const top = discardPile[discardPile.length - 1];
    drawPile = shuffle([...discardPile.slice(0, -1)]);
    discardPile = [top];
  }
  const drawn = drawTopCard(drawPile);
  if (!drawn) return null;

  return {
    ...state,
    hands: state.hands.map((h, i) => (i === state.currentPlayer ? [...h, drawn.card] : h)),
    drawPile: drawn.nextDrawPile,
    discardPile,
    phase: "discard",
    drewFromDiscard: false,
  };
}

function handleDiscard(
  state: GinRummyState,
  payload: unknown,
  playerIndex: number,
): GinRummyState | null {
  const parsed = zGinRummyMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  if (move.type !== "discard" && move.type !== "knock") return null;

  const hand = state.hands[playerIndex];
  const { handIndex } = move;
  if (handIndex < 0 || handIndex >= hand.length) return null;

  // Cannot return the card just drawn from the discard pile
  if (state.drewFromDiscard && handIndex === hand.length - 1) return null;

  const discardedCard = hand[handIndex];
  const newHand = hand.filter((_, i) => i !== handIndex);

  if (move.type === "knock") {
    const { deadwood } = findBestMelds(newHand);
    if (deadwoodValue(deadwood) > 10) return null;
    return scoreAndAdvance(state, playerIndex, newHand);
  }

  // Regular discard — pass turn to opponent
  return {
    ...state,
    hands: state.hands.map((h, i) => (i === playerIndex ? newHand : h)),
    discardPile: [...state.discardPile, discardedCard],
    phase: "draw",
    currentPlayer: 1 - playerIndex,
    drewFromDiscard: false,
  };
}

// ── Game logic export ──────────────────────────────────────────────────────────

const suitIcon: Record<string, string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};

export const ginRummyLogic: GameLogic<GinRummyState, GinRummyView> = {
  minPlayers: gamePlayerLimits.ginRummy.min,
  maxPlayers: gamePlayerLimits.ginRummy.max,

  start: (numPlayers, rawOptions) => {
    const parsed = zGinRummyOptions.safeParse(rawOptions);
    const options: GinRummyOptions = parsed.success ? parsed.data : {};
    const rawDealer = options.initialDealer;
    const dealer =
      rawDealer === "random"
        ? Math.floor(Math.random() * numPlayers)
        : typeof rawDealer === "number"
          ? Math.max(0, Math.min(numPlayers - 1, rawDealer))
          : 0;
    return dealNewRound([0, 0], dealer, null);
  },

  update: (state, payload, playerIndex) => {
    if (playerIndex !== state.currentPlayer) return null;
    if (state.phase === "finished") return null;
    if (state.phase === "draw") return handleDraw(state, payload);
    if (state.phase === "discard") return handleDiscard(state, payload, playerIndex);
    return null;
  },

  isDone: (state) => state.phase === "finished",

  viewAs: (state, playerIndex) => {
    const myHand = playerIndex >= 0 ? (state.hands[playerIndex] ?? []) : [];
    const { melds, deadwood } = findBestMelds(myHand);

    // Map melded card objects back to hand indices (deck has no duplicates)
    const meldedKeys = new Set(melds.flat().map((c) => `${c.rank}-${c.suit}`));
    const myMeldedHandIndices = myHand
      .map((c, i) => (meldedKeys.has(`${c.rank}-${c.suit}`) ? i : -1))
      .filter((i) => i >= 0);

    // Which cards can be knocked with (discard-phase only, current player only)
    const knockableHandIndices: number[] = [];
    if (state.phase === "discard" && playerIndex === state.currentPlayer) {
      for (let i = 0; i < myHand.length; i++) {
        if (state.drewFromDiscard && i === myHand.length - 1) continue;
        const { deadwood: dw } = findBestMelds(myHand.filter((_, j) => j !== i));
        if (deadwoodValue(dw) <= 10) knockableHandIndices.push(i);
      }
    }

    const opponentIdx = playerIndex >= 0 ? 1 - playerIndex : -1;
    const opponentHandCount = opponentIdx >= 0 ? (state.hands[opponentIdx]?.length ?? 0) : 0;
    const discardTop = state.discardPile[state.discardPile.length - 1] ?? null;

    return {
      phase: state.phase,
      myHand,
      myMeldedHandIndices,
      myDeadwoodValue: deadwoodValue(deadwood),
      knockableHandIndices,
      opponentHandCount,
      drawPileCount: state.drawPile.length,
      discardTop,
      currentPlayer: state.currentPlayer,
      myIndex: playerIndex,
      scores: state.scores,
      dealer: state.dealer,
      drewFromDiscard: state.drewFromDiscard,
      lastRoundResult: state.lastRoundResult,
    };
  },

  tagView: (view) => ({ type: "ginRummy", view }),

  describeMove: (prev, _next, payload, playerIndex) => {
    const parsed = zGinRummyMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;
    if (move.type === "drawStock") return " drew from the stock";
    if (move.type === "drawDiscard") {
      const top = prev.discardPile[prev.discardPile.length - 1];
      return top
        ? ` took the ${top.rank}${suitIcon[top.suit] ?? top.suit} from the discard`
        : " drew from the discard";
    }
    if (move.type === "discard") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card
        ? ` discarded the ${card.rank}${suitIcon[card.suit] ?? card.suit}`
        : " discarded a card";
    }
    if (move.type === "knock") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card
        ? ` knocked (discarding ${card.rank}${suitIcon[card.suit] ?? card.suit})`
        : " knocked";
    }
    return " made a move";
  },
};

export const ginRummyGameService = new GameService<GinRummyState, GinRummyView>(ginRummyLogic);
