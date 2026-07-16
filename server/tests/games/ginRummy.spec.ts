import { describe, expect, it } from "vitest";
import {
  cardValue,
  deadwoodValue,
  findBestMelds,
  ginRummyLogic,
} from "../../src/games/ginRummy.ts";
import type { GinRummyState, PlayingCard } from "@shufflr/shared";

// ── Helpers ───────────────────────────────────────────────────────────────────

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

/** Build a minimal draw-phase state with given hands. */
function makeDrawState(overrides: Partial<GinRummyState> = {}): GinRummyState {
  return {
    phase: "draw",
    hands: [
      [C("A"), C("2"), C("3"), C("4"), C("5"), C("6"), C("7"), C("8"), C("9"), C("10")],
      [
        C("J"),
        C("Q"),
        C("K"),
        C("A", "hearts"),
        C("2", "hearts"),
        C("3", "hearts"),
        C("4", "hearts"),
        C("5", "hearts"),
        C("6", "hearts"),
        C("7", "hearts"),
      ],
    ],
    drawPile: [C("8", "hearts"), C("9", "hearts")],
    discardPile: [C("10", "hearts")],
    currentPlayer: 0,
    scores: [0, 0],
    dealer: 0,
    drewFromDiscard: false,
    lastRoundResult: null,
    ...overrides,
  };
}

/** Build a minimal discard-phase state (player 0 has 11 cards). */
function makeDiscardState(
  hand0: PlayingCard[],
  overrides: Partial<GinRummyState> = {},
): GinRummyState {
  return {
    phase: "discard",
    hands: [
      hand0,
      [
        C("J"),
        C("Q"),
        C("K"),
        C("A", "hearts"),
        C("2", "hearts"),
        C("3", "hearts"),
        C("4", "hearts"),
        C("5", "hearts"),
        C("6", "hearts"),
        C("7", "hearts"),
      ],
    ],
    drawPile: [C("8", "hearts")],
    discardPile: [C("10", "hearts")],
    currentPlayer: 0,
    scores: [0, 0],
    dealer: 0,
    drewFromDiscard: false,
    lastRoundResult: null,
    ...overrides,
  };
}

// ── cardValue ─────────────────────────────────────────────────────────────────

describe("cardValue", () => {
  it("returns 1 for Ace", () => {
    expect(cardValue(C("A"))).toBe(1);
  });

  it("returns 10 for Jack", () => {
    expect(cardValue(C("J"))).toBe(10);
  });

  it("returns 10 for Queen", () => {
    expect(cardValue(C("Q"))).toBe(10);
  });

  it("returns 10 for King", () => {
    expect(cardValue(C("K"))).toBe(10);
  });

  it("returns face value for number cards", () => {
    expect(cardValue(C("2"))).toBe(2);
    expect(cardValue(C("5"))).toBe(5);
    expect(cardValue(C("10"))).toBe(10);
  });
});

// ── deadwoodValue ─────────────────────────────────────────────────────────────

describe("deadwoodValue", () => {
  it("returns 0 for empty array", () => {
    expect(deadwoodValue([])).toBe(0);
  });

  it("sums card values", () => {
    expect(deadwoodValue([C("A"), C("5"), C("K")])).toBe(16);
  });
});

// ── findBestMelds ─────────────────────────────────────────────────────────────

describe("findBestMelds", () => {
  it("returns empty result for empty hand", () => {
    const { melds, deadwood } = findBestMelds([]);
    expect(melds).toHaveLength(0);
    expect(deadwood).toHaveLength(0);
  });

  it("detects a set of three", () => {
    const hand = [C("7"), C("7", "hearts"), C("7", "diamonds"), C("K", "spades")];
    const { melds, deadwood } = findBestMelds(hand);
    expect(melds).toHaveLength(1);
    expect(melds[0]).toHaveLength(3);
    expect(deadwood).toHaveLength(1);
    expect(deadwood[0].rank).toBe("K");
  });

  it("detects a set of four", () => {
    const hand = [C("7"), C("7", "hearts"), C("7", "diamonds"), C("7", "spades")];
    const { melds, deadwood } = findBestMelds(hand);
    expect(melds).toHaveLength(1);
    expect(melds[0]).toHaveLength(4);
    expect(deadwood).toHaveLength(0);
  });

  it("detects a run of three", () => {
    const hand = [C("4", "hearts"), C("5", "hearts"), C("6", "hearts"), C("K")];
    const { melds, deadwood } = findBestMelds(hand);
    expect(melds).toHaveLength(1);
    expect(melds[0]).toHaveLength(3);
    expect(deadwood[0].rank).toBe("K");
  });

  it("detects a run starting with Ace (ace-low)", () => {
    const hand = [C("A", "spades"), C("2", "spades"), C("3", "spades")];
    const { melds, deadwood } = findBestMelds(hand);
    expect(melds).toHaveLength(1);
    expect(deadwood).toHaveLength(0);
  });

  it("does NOT make Q-K-A a run (ace is not high)", () => {
    const hand = [C("Q", "spades"), C("K", "spades"), C("A", "spades")];
    const { melds, deadwood } = findBestMelds(hand);
    expect(melds).toHaveLength(0);
    expect(deadwood).toHaveLength(3);
  });

  it("picks the arrangement that minimises deadwood", () => {
    // 5♥ could go with a set (5♥ 5♦ 5♣) or a run (3♥ 4♥ 5♥)
    // set leaves DW=3+4=7; run leaves DW=5♦+5♣=10 → set is better
    const hand = [C("5", "hearts"), C("5", "diamonds"), C("5"), C("3", "hearts"), C("4", "hearts")];
    const { deadwood } = findBestMelds(hand);
    expect(deadwoodValue(deadwood)).toBe(7);
  });

  it("handles all 10 cards melded", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"), // run of clubs
      C("4"),
      C("5"),
      C("6"),
      C("7"), // run of clubs
      C("K"),
      C("K", "hearts"),
      C("K", "diamonds"), // set
    ];
    const { deadwood } = findBestMelds(hand);
    expect(deadwoodValue(deadwood)).toBe(0);
  });

  it("handles hand with no melds", () => {
    const hand = [C("A"), C("3", "hearts"), C("5", "diamonds"), C("7", "spades")];
    const { melds, deadwood } = findBestMelds(hand);
    expect(melds).toHaveLength(0);
    expect(deadwood).toHaveLength(4);
  });

  it("prefers longer run over shorter when it reduces deadwood more", () => {
    // Run A-2-3-4-5 of spades: all melded, deadwood = 0
    const hand = [
      C("A", "spades"),
      C("2", "spades"),
      C("3", "spades"),
      C("4", "spades"),
      C("5", "spades"),
    ];
    const { melds, deadwood } = findBestMelds(hand);
    // Should recognise the run of 5
    expect(melds).toHaveLength(1);
    expect(melds[0]).toHaveLength(5);
    expect(deadwood).toHaveLength(0);
  });
});

// ── initialDealer option ──────────────────────────────────────────────────────

describe("GinRummy initialDealer option", () => {
  it("defaults to dealer=0 when no option is given", () => {
    const state = ginRummyLogic.start(2);
    expect(state.dealer).toBe(0);
    expect(state.currentPlayer).toBe(1); // non-dealer goes first
  });

  it("seat 1 as initial dealer makes seat 0 go first", () => {
    const state = ginRummyLogic.start(2, { initialDealer: 1 });
    expect(state.dealer).toBe(1);
    expect(state.currentPlayer).toBe(0);
  });

  it("random dealer produces a valid seat 0 or 1", () => {
    for (let i = 0; i < 20; i++) {
      const state = ginRummyLogic.start(2, { initialDealer: "random" });
      expect([0, 1]).toContain(state.dealer);
    }
  });
});

// ── ginRummyLogic.start ───────────────────────────────────────────────────────

describe("ginRummyLogic.start", () => {
  it("deals 10 cards to each player", () => {
    const state = ginRummyLogic.start(2);
    expect(state.hands[0]).toHaveLength(10);
    expect(state.hands[1]).toHaveLength(10);
  });

  it("starts in draw phase", () => {
    const state = ginRummyLogic.start(2);
    expect(state.phase).toBe("draw");
  });

  it("dealer is 0, non-dealer (1) goes first", () => {
    const state = ginRummyLogic.start(2);
    expect(state.dealer).toBe(0);
    expect(state.currentPlayer).toBe(1);
  });

  it("scores start at 0,0", () => {
    const state = ginRummyLogic.start(2);
    expect(state.scores).toEqual([0, 0]);
  });

  it("discard pile has one card", () => {
    const state = ginRummyLogic.start(2);
    expect(state.discardPile).toHaveLength(1);
  });

  it("draw pile has 31 cards (52 - 10 - 10 - 1)", () => {
    const state = ginRummyLogic.start(2);
    expect(state.drawPile).toHaveLength(31);
  });
});

// ── ginRummyLogic.update — draw phase ─────────────────────────────────────────

describe("drawStock", () => {
  it("adds a card to current player's hand and transitions to discard", () => {
    const state = makeDrawState();
    const result = ginRummyLogic.update(state, { type: "drawStock" }, 0);
    expect(result).not.toBeNull();
    expect(result!.hands[0]).toHaveLength(11);
    expect(result!.phase).toBe("discard");
    expect(result!.drawPile).toHaveLength(state.drawPile.length - 1);
  });

  it("sets drewFromDiscard to false after drawing from stock", () => {
    const state = makeDrawState();
    const result = ginRummyLogic.update(state, { type: "drawStock" }, 0)!;
    expect(result.drewFromDiscard).toBe(false);
  });

  it("reshuffles discard into stock when stock is empty", () => {
    const state = makeDrawState({
      drawPile: [],
      discardPile: [C("2", "spades"), C("3", "spades"), C("4", "spades")],
    });
    const result = ginRummyLogic.update(state, { type: "drawStock" }, 0)!;
    expect(result).not.toBeNull();
    // drew 1 card, discard pile kept its top card
    expect(result.discardPile).toHaveLength(1);
    expect(result.hands[0]).toHaveLength(11);
  });

  it("returns null when stock AND discard are empty", () => {
    const state = makeDrawState({ drawPile: [], discardPile: [] });
    const result = ginRummyLogic.update(state, { type: "drawStock" }, 0);
    expect(result).toBeNull();
  });

  it("rejects move by wrong player", () => {
    const state = makeDrawState({ currentPlayer: 1 });
    const result = ginRummyLogic.update(state, { type: "drawStock" }, 0);
    expect(result).toBeNull();
  });

  it("rejects discard move during draw phase", () => {
    const state = makeDrawState();
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 0 }, 0);
    expect(result).toBeNull();
  });
});

describe("drawDiscard", () => {
  it("takes top of discard into hand and transitions to discard", () => {
    const state = makeDrawState();
    const topCard = state.discardPile[state.discardPile.length - 1];
    const result = ginRummyLogic.update(state, { type: "drawDiscard" }, 0)!;
    expect(result).not.toBeNull();
    expect(result.hands[0]).toHaveLength(11);
    expect(result.hands[0][result.hands[0].length - 1]).toEqual(topCard);
    expect(result.discardPile).toHaveLength(state.discardPile.length - 1);
    expect(result.drewFromDiscard).toBe(true);
    expect(result.phase).toBe("discard");
  });

  it("returns null when discard pile is empty", () => {
    const state = makeDrawState({ discardPile: [] });
    const result = ginRummyLogic.update(state, { type: "drawDiscard" }, 0);
    expect(result).toBeNull();
  });
});

// ── ginRummyLogic.update — discard phase ──────────────────────────────────────

describe("discard move", () => {
  it("removes card from hand, adds to discard, passes turn to opponent", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand);
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 0 }, 0)!;
    expect(result).not.toBeNull();
    expect(result.hands[0]).toHaveLength(10);
    expect(result.hands[0]).not.toContainEqual(C("A"));
    expect(result.discardPile[result.discardPile.length - 1]).toEqual(C("A"));
    expect(result.currentPlayer).toBe(1);
    expect(result.phase).toBe("draw");
  });

  it("cannot discard the card just drawn from discard (drewFromDiscard=true, last index)", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand, { drewFromDiscard: true });
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 10 }, 0);
    expect(result).toBeNull();
  });

  it("CAN discard a different card even when drewFromDiscard=true", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand, { drewFromDiscard: true });
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 0 }, 0);
    expect(result).not.toBeNull();
  });

  it("rejects out-of-bounds handIndex", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand);
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 99 }, 0);
    expect(result).toBeNull();
  });

  it("rejects drawStock during discard phase", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand);
    const result = ginRummyLogic.update(state, { type: "drawStock" }, 0);
    expect(result).toBeNull();
  });

  it("rejects move by wrong player in discard phase", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand);
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 0 }, 1);
    expect(result).toBeNull();
  });

  it("rejects moves in finished state", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand, { phase: "finished" });
    const result = ginRummyLogic.update(state, { type: "discard", handIndex: 0 }, 0);
    expect(result).toBeNull();
  });
});

// ── knock ─────────────────────────────────────────────────────────────────────

describe("knock", () => {
  it("rejects knock when deadwood > 10 after discard", () => {
    // All mismatched high cards → no melds, high DW after any discard
    const hand = [
      C("K"),
      C("Q", "hearts"),
      C("J", "diamonds"),
      C("10", "spades"),
      C("9"),
      C("8", "hearts"),
      C("7", "diamonds"),
      C("6", "spades"),
      C("5"),
      C("4", "hearts"),
      C("3", "diamonds"), // index 10: discard this; remaining DW = K+Q+J+10+9+8+7+6+5+4 = 70 > 10
    ];
    const state = makeDiscardState(hand);
    const result = ginRummyLogic.update(state, { type: "knock", handIndex: 10 }, 0);
    expect(result).toBeNull();
  });

  it("knock scores correctly when knocker wins (knocker DW < opp DW)", () => {
    // Gin hand: after discarding K, A-10 of clubs (10 cards) forms run A-2-3, 4-5-6, 7-8-9-10 = DW 0
    const ginHand: PlayingCard[] = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("K"), // index 10: discard K
    ];
    const oppHandNoMelds: PlayingCard[] = [
      C("K", "hearts"),
      C("Q", "diamonds"),
      C("J", "spades"),
      C("9", "hearts"),
      C("8", "diamonds"),
      C("7", "spades"),
      C("6", "hearts"),
      C("5", "diamonds"),
      C("4", "spades"),
      C("2", "spades"), // DW = 10+10+10+9+8+7+6+5+4+2 = 71
    ];
    const state: GinRummyState = {
      phase: "discard",
      hands: [ginHand, oppHandNoMelds],
      drawPile: [],
      discardPile: [C("3", "spades")],
      currentPlayer: 0,
      scores: [0, 0],
      dealer: 0,
      drewFromDiscard: false,
      lastRoundResult: null,
    };
    const result = ginRummyLogic.update(state, { type: "knock", handIndex: 10 }, 0)!;
    expect(result).not.toBeNull();
    const r = result.lastRoundResult!;
    expect(r.knocker).toBe(0);
    expect(r.isGin).toBe(true);
    expect(r.knockerDeadwoodValue).toBe(0);
    // gin: no layoff, opponent DW = full deadwood
    expect(r.opponentDeadwoodValue).toBe(71);
    expect(r.pointsScored).toBe(91); // 20 + 71
    expect(r.roundWinner).toBe(0);
  });

  it("undercut: opponent's deadwood ≤ knocker's, opponent scores 10 + diff", () => {
    // Knocker (P0) knocks with DW=5 (two 2s and a 3♠ after discarding K); no run/set from these
    // Opponent (P1) has DW=3 after melds → undercut, opp wins 10+(5-3)=12
    const knockerH: PlayingCard[] = [
      C("9"),
      C("9", "hearts"),
      C("9", "diamonds"), // set → melded
      C("J", "hearts"),
      C("J", "diamonds"),
      C("J", "spades"), // set → melded
      C("Q", "hearts"),
      C("Q", "diamonds"),
      C("Q", "spades"), // set → melded
      C("5"), // index 9: DW=5, discard to knock (remaining DW=5 ≤ 10)
      C("K"), // index 10: discard K to knock
    ];
    // After discarding K (index 10): melds = 9s+Js+Qs, deadwood = 5♣ → DW=5
    const oppH: PlayingCard[] = [
      C("8"),
      C("8", "hearts"),
      C("8", "diamonds"), // set → melded
      C("2", "hearts"),
      C("3", "hearts"),
      C("4", "hearts"), // run → melded
      C("K", "hearts"),
      C("K", "diamonds"),
      C("K", "spades"), // set → melded
      C("3"), // deadwood = 3 (no layoff onto Ks/8s/hearts-run possible from 3♣)
    ];
    const st: GinRummyState = {
      phase: "discard",
      hands: [knockerH, oppH],
      drawPile: [],
      discardPile: [C("3", "diamonds")],
      currentPlayer: 0,
      scores: [0, 0],
      dealer: 0,
      drewFromDiscard: false,
      lastRoundResult: null,
    };
    const result = ginRummyLogic.update(st, { type: "knock", handIndex: 10 }, 0)!;
    expect(result).not.toBeNull();
    const r = result.lastRoundResult!;
    expect(r.isGin).toBe(false);
    expect(r.knockerDeadwoodValue).toBe(5);
    expect(r.opponentDeadwoodValue).toBe(3); // 3♣ can't layer off onto any knocker meld
    expect(r.roundWinner).toBe(1); // opponent wins (undercut: 3 < 5)
    expect(r.pointsScored).toBe(12); // 10 + (5-3) = 12
  });

  it("scores correctly when knocker wins (knocker DW < opp DW)", () => {
    // P0 knocks: melds 3 sets, DW = 2 (single 2♣)
    // P1: no melds at all, DW = 30
    const hand0: PlayingCard[] = [
      C("K"),
      C("K", "hearts"),
      C("K", "diamonds"), // set K
      C("Q"),
      C("Q", "hearts"),
      C("Q", "diamonds"), // set Q
      C("J"),
      C("J", "hearts"),
      C("J", "diamonds"), // set J
      C("2"), // DW = 2 ≤ 10 → knock
      C("A", "spades"), // discard this (index 10)
    ];
    const hand1: PlayingCard[] = [
      C("3"),
      C("5", "hearts"),
      C("7", "diamonds"),
      C("9", "spades"),
      C("A"),
      C("4", "hearts"),
      C("6", "diamonds"),
      C("8", "spades"),
      C("2", "spades"),
      C("10", "hearts"),
    ];
    const st: GinRummyState = {
      phase: "discard",
      hands: [hand0, hand1],
      drawPile: [],
      discardPile: [C("3", "diamonds")],
      currentPlayer: 0,
      scores: [0, 0],
      dealer: 0,
      drewFromDiscard: false,
      lastRoundResult: null,
    };
    const result = ginRummyLogic.update(st, { type: "knock", handIndex: 10 }, 0)!;
    expect(result).not.toBeNull();
    const r = result.lastRoundResult!;
    expect(r.isGin).toBe(false);
    expect(r.knockerDeadwoodValue).toBe(2);
    // Opp has no melds, no layoffs possible onto K/Q/J sets
    expect(r.roundWinner).toBe(0);
    expect(r.pointsScored).toBe(r.opponentDeadwoodValue - 2);
  });
});

// ── scoring and game end ──────────────────────────────────────────────────────

describe("game end", () => {
  it("transitions to finished when winner reaches 100", () => {
    // Give P0 score 99; P0 will get 5+ points from a gin knock
    const ginHand: PlayingCard[] = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("K"), // discard K (index 10) → remaining is run A-10 of clubs = 0 DW (gin!)
    ];
    const oppHand: PlayingCard[] = [
      C("K", "hearts"),
      C("Q", "hearts"),
      C("J", "hearts"),
      C("10", "hearts"),
      C("9", "hearts"),
      C("8", "hearts"),
      C("7", "hearts"),
      C("6", "hearts"),
      C("5", "hearts"),
      C("4", "hearts"),
    ];
    const st: GinRummyState = {
      phase: "discard",
      hands: [ginHand, oppHand],
      drawPile: [],
      discardPile: [C("3", "diamonds")],
      currentPlayer: 0,
      scores: [99, 0],
      dealer: 0,
      drewFromDiscard: false,
      lastRoundResult: null,
    };
    const result = ginRummyLogic.update(st, { type: "knock", handIndex: 10 }, 0)!;
    expect(result).not.toBeNull();
    expect(result.phase).toBe("finished");
    expect(result.scores[0]).toBeGreaterThanOrEqual(100);
  });

  it("starts a new round (does NOT finish) when neither player reaches 100", () => {
    const ginHand: PlayingCard[] = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("K"),
    ];
    const oppHand: PlayingCard[] = [
      C("A", "hearts"),
      C("2", "hearts"),
      C("3", "hearts"),
      C("4", "hearts"),
      C("5", "hearts"),
      C("6", "hearts"),
      C("7", "hearts"),
      C("8", "hearts"),
      C("9", "hearts"),
      C("10", "hearts"),
    ];
    const st: GinRummyState = {
      phase: "discard",
      hands: [ginHand, oppHand],
      drawPile: [],
      discardPile: [C("3", "diamonds")],
      currentPlayer: 0,
      scores: [0, 0],
      dealer: 0,
      drewFromDiscard: false,
      lastRoundResult: null,
    };
    const result = ginRummyLogic.update(st, { type: "knock", handIndex: 10 }, 0)!;
    expect(result).not.toBeNull();
    expect(result.phase).toBe("draw"); // new round started
    expect(result.dealer).toBe(1); // dealer rotates
  });
});

// ── isDone ────────────────────────────────────────────────────────────────────

describe("isDone", () => {
  it("returns false in draw phase", () => {
    expect(ginRummyLogic.isDone(makeDrawState())).toBe(false);
  });

  it("returns true in finished phase", () => {
    expect(ginRummyLogic.isDone(makeDrawState({ phase: "finished" }))).toBe(true);
  });
});

// ── viewAs ────────────────────────────────────────────────────────────────────

describe("viewAs", () => {
  it("returns correct myHand for player 0", () => {
    const state = makeDrawState();
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.myHand).toEqual(state.hands[0]);
    expect(view.myIndex).toBe(0);
  });

  it("returns opponent hand count (not actual cards)", () => {
    const state = makeDrawState();
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.opponentHandCount).toBe(state.hands[1].length);
  });

  it("includes current discardTop", () => {
    const state = makeDrawState();
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.discardTop).toEqual(state.discardPile[state.discardPile.length - 1]);
  });

  it("returns null discardTop when discard pile is empty", () => {
    const state = makeDrawState({ discardPile: [] });
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.discardTop).toBeNull();
  });

  it("computes myMeldedHandIndices for melded cards", () => {
    const meldedHand = [
      C("7"),
      C("7", "hearts"),
      C("7", "diamonds"), // indices 0,1,2 — set
      C("K"),
      C("K", "hearts"),
      C("K", "diamonds"), // indices 3,4,5 — set
      C("Q"),
      C("Q", "hearts"),
      C("Q", "diamonds"), // indices 6,7,8 — set
      C("2"), // index 9 — deadwood
    ];
    const baseState = makeDrawState();
    const state = { ...baseState, hands: [meldedHand, baseState.hands[1]] };
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.myMeldedHandIndices).toContain(0);
    expect(view.myMeldedHandIndices).toContain(1);
    expect(view.myMeldedHandIndices).toContain(2);
    expect(view.myMeldedHandIndices).not.toContain(9);
  });

  it("computes knockableHandIndices in discard phase", () => {
    // Hand: 3 sets (9 cards melded) + A (DW=1) + K (DW=10)
    // If we discard A (index 9): remaining DW = 10 → knockable
    // If we discard K (index 10): remaining DW = 1 → knockable
    const hand: PlayingCard[] = [
      C("7"),
      C("7", "hearts"),
      C("7", "diamonds"),
      C("K"),
      C("K", "hearts"),
      C("K", "diamonds"),
      C("Q"),
      C("Q", "hearts"),
      C("Q", "diamonds"),
      C("A"), // index 9
      C("5"), // index 10
    ];
    const state: GinRummyState = {
      phase: "discard",
      hands: [hand, []],
      drawPile: [],
      discardPile: [C("3", "diamonds")],
      currentPlayer: 0,
      scores: [0, 0],
      dealer: 0,
      drewFromDiscard: false,
      lastRoundResult: null,
    };
    const view = ginRummyLogic.viewAs(state, 0);
    // After discarding A (idx 9): DW=5 ≤ 10 → knockable
    // After discarding 5 (idx 10): DW=1 ≤ 10 → knockable
    expect(view.knockableHandIndices).toContain(9);
    expect(view.knockableHandIndices).toContain(10);
  });

  it("does not include drawn-from-discard card in knockableHandIndices", () => {
    // drewFromDiscard=true means last card (index 10) cannot be re-discarded
    const hand: PlayingCard[] = [
      C("7"),
      C("7", "hearts"),
      C("7", "diamonds"),
      C("K"),
      C("K", "hearts"),
      C("K", "diamonds"),
      C("Q"),
      C("Q", "hearts"),
      C("Q", "diamonds"),
      C("A"), // index 9
      C("5"), // index 10 — the drawn card, cannot discard
    ];
    const state: GinRummyState = {
      phase: "discard",
      hands: [hand, []],
      drawPile: [],
      discardPile: [C("3", "diamonds")],
      currentPlayer: 0,
      scores: [0, 0],
      dealer: 0,
      drewFromDiscard: true,
      lastRoundResult: null,
    };
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.knockableHandIndices).not.toContain(10);
  });

  it("returns empty knockableHandIndices in draw phase", () => {
    const state = makeDrawState();
    const view = ginRummyLogic.viewAs(state, 0);
    expect(view.knockableHandIndices).toHaveLength(0);
  });

  it("handles observer (playerIndex=-1) without crashing", () => {
    const state = makeDrawState();
    const view = ginRummyLogic.viewAs(state, -1);
    expect(view.myHand).toHaveLength(0);
    expect(view.opponentHandCount).toBe(0);
  });
});

// ── tagView ───────────────────────────────────────────────────────────────────

describe("tagView", () => {
  it("wraps view with ginRummy type tag", () => {
    const state = makeDrawState();
    const view = ginRummyLogic.viewAs(state, 0);
    const tagged = ginRummyLogic.tagView(view);
    expect(tagged.type).toBe("ginRummy");
    expect(tagged.view).toBe(view);
  });
});

// ── describeMove ──────────────────────────────────────────────────────────────

describe("describeMove", () => {
  it("describes drawStock", () => {
    const state = makeDrawState();
    const desc = ginRummyLogic.describeMove(state, state, { type: "drawStock" }, 0);
    expect(desc).toContain("stock");
  });

  it("describes drawDiscard with card name", () => {
    const state = makeDrawState({ discardPile: [C("10", "hearts")] });
    const desc = ginRummyLogic.describeMove(state, state, { type: "drawDiscard" }, 0);
    expect(desc).toContain("10");
  });

  it("describes discard with card name", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand);
    const desc = ginRummyLogic.describeMove(state, state, { type: "discard", handIndex: 0 }, 0);
    expect(desc).toContain("A");
  });

  it("describes knock", () => {
    const hand = [
      C("A"),
      C("2"),
      C("3"),
      C("4"),
      C("5"),
      C("6"),
      C("7"),
      C("8"),
      C("9"),
      C("10"),
      C("J"),
    ];
    const state = makeDiscardState(hand);
    const desc = ginRummyLogic.describeMove(state, state, { type: "knock", handIndex: 0 }, 0);
    expect(desc).toContain("knock");
  });

  it("returns fallback for invalid move", () => {
    const state = makeDrawState();
    const desc = ginRummyLogic.describeMove(state, state, { type: "badMove" }, 0);
    expect(typeof desc).toBe("string");
  });
});
