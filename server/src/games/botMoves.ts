import type {
  CardSuit,
  GameKey,
  PlayingCard,
  StandardCardSuit,
  CrazyEightsState,
  EuchreState,
  PinochleState,
  GinRummyState,
  SwitchState,
  PresidentState,
  NimState,
  GuessState,
  CardRank,
  SpadesState,
} from "@shufflr/shared";
import { findBestMelds, deadwoodValue } from "./ginRummy.ts";
import { STANDARD_SUITS } from "@shufflr/shared";
import { calcMeld, getValidPlayIndices } from "./pinochle.ts";

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomSuit(): StandardCardSuit {
  return pick([...STANDARD_SUITS]);
}

// ── Nim ──────────────────────────────────────────────────────────────────────

function nimBotMove(state: NimState): unknown {
  const max = Math.min(3, state.remaining);
  return Math.floor(Math.random() * max) + 1;
}

// ── Guess ────────────────────────────────────────────────────────────────────

function guessBotMove(_state: GuessState): unknown {
  return Math.floor(Math.random() * 100) + 1;
}

// ── Crazy Eights ─────────────────────────────────────────────────────────────

function crazyEightsBotMove(state: CrazyEightsState): unknown {
  const hand = state.hands[state.currentPlayer];
  const top = state.discardPile[state.discardPile.length - 1];

  const playable: number[] = [];
  for (let i = 0; i < hand.length; i++) {
    const c = hand[i];
    if (c.rank === "8" || c.suit === state.activeSuit || c.rank === top.rank) {
      playable.push(i);
    }
  }

  if (playable.length === 0) return { type: "draw" };

  const idx = pick(playable);
  const card = hand[idx];
  if (card.rank === "8") {
    return { type: "playCard", handIndex: idx, declaredSuit: randomSuit() };
  }
  return { type: "playCard", handIndex: idx };
}

// ── Switch ───────────────────────────────────────────────────────────────────

function isBlackJack(c: PlayingCard) {
  return c.rank === "J" && (c.suit === "spades" || c.suit === "clubs");
}
function isRedJack(c: PlayingCard) {
  return c.rank === "J" && (c.suit === "hearts" || c.suit === "diamonds");
}

function switchBotMove(state: SwitchState): unknown {
  const hand = state.hands[state.currentPlayer];
  const top = state.discardPile[state.discardPile.length - 1];

  const playable: number[] = [];
  for (let i = 0; i < hand.length; i++) {
    const c = hand[i];
    if (state.pendingDraw?.type === "draw2") {
      if (c.rank === "2") playable.push(i);
    } else if (state.pendingDraw?.type === "blackJack") {
      if (isBlackJack(c) || isRedJack(c)) playable.push(i);
    } else if (c.rank === "A" || c.suit === state.activeSuit || c.rank === top.rank) {
      playable.push(i);
    }
  }

  if (playable.length === 0) return { type: "draw" };

  const idx = pick(playable);
  const card = hand[idx];
  if (card.rank === "A") {
    return { type: "playCard", handIndex: idx, declaredSuit: randomSuit() };
  }
  return { type: "playCard", handIndex: idx };
}

// ── President ────────────────────────────────────────────────────────────────

const PRESIDENT_RANK_ORDER: CardRank[] = [
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
  "A",
  "2",
];

function rankValue(rank: CardRank): number {
  return PRESIDENT_RANK_ORDER.indexOf(rank);
}

const REQUESTABLE_RANKS: CardRank[] = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

function presidentBotMove(state: PresidentState): unknown {
  const hand = state.hands[state.currentPlayer];

  if (state.phase === "trading") {
    if (state.tradeStep === "presidentRequesting" || state.tradeStep === "vpRequesting") {
      return { type: "requestCard", rank: pick(REQUESTABLE_RANKS) };
    }
    if (state.tradeStep === "presidentReturning" || state.tradeStep === "vpReturning") {
      return { type: "returnCard", handIndex: Math.floor(Math.random() * hand.length) };
    }
  }

  // Playing phase
  if (state.mustLeadThreeOfClubs) {
    const idx = hand.findIndex((c) => c.rank === "3" && c.suit === "clubs");
    if (idx >= 0) return { type: "playCards", handIndices: [idx] };
  }

  // Group hand cards by rank
  const byRank = new Map<CardRank, number[]>();
  for (let i = 0; i < hand.length; i++) {
    const r = hand[i].rank;
    if (r === "JOKER") continue;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r)!.push(i);
  }

  if (state.trickTopRank === null) {
    // Leading: play a random single card
    const ranks = [...byRank.keys()];
    if (ranks.length > 0) {
      const rank = pick(ranks);
      return { type: "playCards", handIndices: [byRank.get(rank)![0]] };
    }
    return { type: "pass" };
  }

  // Following: find valid plays
  const trickSize = state.trickSize ?? 1;
  const topVal = rankValue(state.trickTopRank);
  const candidates: number[][] = [];

  for (const [rank, indices] of byRank) {
    if (rank === "2" && indices.length >= trickSize) {
      candidates.push(indices.slice(0, trickSize));
    } else if (indices.length >= trickSize && rankValue(rank) > topVal) {
      candidates.push(indices.slice(0, trickSize));
    }
  }

  if (candidates.length > 0) {
    return { type: "playCards", handIndices: pick(candidates) };
  }

  return { type: "pass" };
}

// ── Euchre ───────────────────────────────────────────────────────────────────

function euchreLeftBowerSuit(trump: CardSuit): CardSuit {
  if (trump === "hearts") return "diamonds";
  if (trump === "diamonds") return "hearts";
  if (trump === "spades") return "clubs";
  return "spades";
}

function euchreEffectiveSuit(card: PlayingCard, trump: CardSuit): CardSuit {
  if (card.rank === "J" && card.suit === euchreLeftBowerSuit(trump)) return trump;
  return card.suit;
}

function countSuitInHand(hand: PlayingCard[], suit: CardSuit): number {
  return hand.filter((c) => euchreEffectiveSuit(c, suit) === suit).length;
}

function euchreBotMove(state: EuchreState): unknown {
  const hand = state.hands[state.currentPlayer];

  if (state.phase === "bidding1") {
    const upSuit = state.upCard?.suit;
    if (upSuit && countSuitInHand(hand, upSuit) >= 3) {
      return { type: "orderUp" };
    }
    return { type: "pass" };
  }

  if (state.phase === "discarding") {
    return { type: "discard", handIndex: Math.floor(Math.random() * hand.length) };
  }

  if (state.phase === "bidding2") {
    const turnedDownSuit = state.upCard?.suit;
    const suits: CardSuit[] = ["clubs", "diamonds", "hearts", "spades"];
    const validSuits = suits.filter((s) => s !== turnedDownSuit);

    const strongSuit = validSuits.find((s) => countSuitInHand(hand, s) >= 3);
    if (strongSuit) {
      return { type: "callSuit", suit: strongSuit };
    }

    // Dealer must call unless noStickTheDealer is enabled
    if (state.currentPlayer === state.dealer && !state.options?.noStickTheDealer) {
      return { type: "callSuit", suit: pick(validSuits) };
    }

    return { type: "pass" };
  }

  if (state.phase === "playing") {
    const playable: number[] = [];
    if (state.ledSuit && state.trumpSuit) {
      const canFollow = hand.some(
        (c) => euchreEffectiveSuit(c, state.trumpSuit!) === state.ledSuit,
      );
      for (let i = 0; i < hand.length; i++) {
        if (canFollow) {
          if (euchreEffectiveSuit(hand[i], state.trumpSuit) === state.ledSuit) playable.push(i);
        } else {
          playable.push(i);
        }
      }
    } else {
      for (let i = 0; i < hand.length; i++) playable.push(i);
    }
    return { type: "playCard", handIndex: pick(playable) };
  }

  return null;
}

// ── Pinochle ─────────────────────────────────────────────────────────────────

function pinochleBotMove(state: PinochleState) {
  if (state.phase === "bidding") {
    // Bid if strong hand; always bid when forced (only non-passed player)
    const nonPassed = state.hasPassed.filter((b) => !b).length;
    if (nonPassed <= 1) {
      return { type: "bid", amount: Math.max(20, state.currentHighBid + 1) };
    }
    // Estimate hand strength: bid 20 if holding 4+ high cards and not already outbid
    const hand = state.hands[state.currentPlayer];
    const highCards = hand.filter((c) => c.rank === "A" || c.rank === "10").length;
    if (state.highBidder === null && highCards >= 4) {
      return { type: "bid", amount: 20 };
    }
    return { type: "pass" };
  }

  if (state.phase === "declareTrump") {
    // Pick the suit yielding the most meld
    const hand = state.hands[state.currentPlayer];
    const best = ([...STANDARD_SUITS] as StandardCardSuit[]).reduce((b, s) =>
      calcMeld(hand, s) >= calcMeld(hand, b) ? s : b,
    );
    return { type: "declareTrump", suit: best };
  }

  if (state.phase === "playing" && state.trumpSuit) {
    const hand = state.hands[state.currentPlayer];
    const valid = getValidPlayIndices(hand, state.currentTrick, state.ledSuit, state.trumpSuit);
    return { type: "playCard", handIndex: valid[Math.floor(Math.random() * valid.length)] };
  }

  return null;
}
// ── Spades ───────────────────────────────────────────────────────────────────

function spadesBotMove(state: SpadesState): unknown {
  if (state.phase === "bidding") {
    const hand = state.hands[state.currentPlayer];
    let estimate = 0;
    for (const card of hand) {
      if (card.suit === "spades") {
        if (card.rank === "A") estimate += 1.0;
        else if (card.rank === "K") estimate += 0.85;
        else if (card.rank === "Q") estimate += 0.65;
        else if (card.rank === "J") estimate += 0.45;
        else if (card.rank === "10") estimate += 0.3;
        else estimate += 0.15;
      } else {
        if (card.rank === "A") estimate += 0.6;
        else if (card.rank === "K") estimate += 0.3;
        else if (card.rank === "Q") estimate += 0.1;
      }
    }
    return { type: "bid", amount: Math.max(1, Math.round(estimate)) };
  }

  if (state.phase === "playing") {
    const hand = state.hands[state.currentPlayer];
    const validIndices: number[] = [];

    if (state.ledSuit !== null) {
      const followIndices = hand
        .map((c, i) => (c.suit === state.ledSuit ? i : -1))
        .filter((i) => i >= 0);
      if (followIndices.length > 0) {
        validIndices.push(...followIndices);
      } else {
        hand.forEach((_, i) => validIndices.push(i));
      }
    } else {
      const onlySpades = hand.every((c) => c.suit === "spades");
      if (state.spadesBroken || onlySpades) {
        hand.forEach((_, i) => validIndices.push(i));
      } else {
        hand.forEach((c, i) => {
          if (c.suit !== "spades") validIndices.push(i);
        });
      }
    }

    const idx = validIndices.length > 0 ? pick(validIndices) : 0;
    return { type: "playCard", handIndex: idx };
  }

  return null;
}

// ── Gin Rummy ─────────────────────────────────────────────────────────────────

function ginRummyBotMove(state: GinRummyState): unknown {
  const hand = state.hands[state.currentPlayer];

  if (state.phase === "draw") {
    // Draw from discard if it improves our deadwood, otherwise draw from stock
    const discardTop = state.discardPile[state.discardPile.length - 1];
    if (discardTop) {
      const currentDW = findBestMelds(hand).deadwood;
      const withCard = [...hand, discardTop];
      // Try discarding each card and see if deadwood improves
      let improves = false;
      for (let i = 0; i < withCard.length; i++) {
        const trial = withCard.filter((_, j) => j !== i);
        if (deadwoodValue(findBestMelds(trial).deadwood) < deadwoodValue(currentDW)) {
          improves = true;
          break;
        }
      }
      if (improves) return { type: "drawDiscard" };
    }
    return { type: "drawStock" };
  }

  if (state.phase === "discard") {
    // Find the card to discard that minimises remaining deadwood
    let bestDW = Infinity;
    let bestIdx = hand.length - 1;
    for (let i = 0; i < hand.length; i++) {
      // Cannot discard the card just drawn from the discard pile (last card, when drewFromDiscard)
      if (state.drewFromDiscard && i === hand.length - 1) continue;
      const trial = hand.filter((_, j) => j !== i);
      const dw = deadwoodValue(findBestMelds(trial).deadwood);
      if (dw < bestDW) {
        bestDW = dw;
        bestIdx = i;
      }
    }
    // Knock if deadwood ≤ 10 after discarding
    if (bestDW <= 10) {
      return { type: "knock", handIndex: bestIdx };
    }
    return { type: "discard", handIndex: bestIdx };
  }

  return null;
}

// ── Registry ─────────────────────────────────────────────────────────────────

type BotMoveGenerator = (state: unknown) => unknown;

export const botMoveGenerators: Record<GameKey, BotMoveGenerator> = {
  nim: nimBotMove as BotMoveGenerator,
  guess: guessBotMove as BotMoveGenerator,
  crazyEights: crazyEightsBotMove as BotMoveGenerator,
  switch: switchBotMove as BotMoveGenerator,
  president: presidentBotMove as BotMoveGenerator,
  euchre: euchreBotMove as BotMoveGenerator,
  pinochle: pinochleBotMove as BotMoveGenerator,
  spades: spadesBotMove as BotMoveGenerator,
  ginRummy: ginRummyBotMove as BotMoveGenerator,
};
