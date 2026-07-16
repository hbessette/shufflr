import { describe, expect, it } from "vitest";
import { calcMeld, getValidPlayIndices, pinochleLogic } from "../../src/games/pinochle.ts";
import type { PinochleState, PlayingCard, StandardCardSuit } from "@shufflr/shared";

// ── Helpers ───────────────────────────────────────────────────────────────────

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "spades"): PlayingCard => ({
  rank,
  suit,
});

/** Build a minimal bidding-phase state. dealer=3, currentPlayer=0. */
function makeBiddingState(overrides: Partial<PinochleState> = {}): PinochleState {
  return {
    phase: "bidding",
    hands: [
      [
        C("A", "spades"),
        C("10", "spades"),
        C("K", "spades"),
        C("Q", "spades"),
        C("J", "spades"),
        C("9", "spades"),
        C("A", "hearts"),
        C("10", "hearts"),
        C("K", "hearts"),
        C("Q", "hearts"),
        C("J", "hearts"),
        C("9", "hearts"),
      ],
      [
        C("A", "diamonds"),
        C("10", "diamonds"),
        C("K", "diamonds"),
        C("Q", "diamonds"),
        C("J", "diamonds"),
        C("9", "diamonds"),
        C("A", "clubs"),
        C("10", "clubs"),
        C("K", "clubs"),
        C("Q", "clubs"),
        C("J", "clubs"),
        C("9", "clubs"),
      ],
      [
        C("A", "spades"),
        C("10", "spades"),
        C("K", "spades"),
        C("Q", "spades"),
        C("J", "spades"),
        C("9", "spades"),
        C("A", "hearts"),
        C("10", "hearts"),
        C("K", "hearts"),
        C("Q", "hearts"),
        C("J", "hearts"),
        C("9", "hearts"),
      ],
      [
        C("A", "diamonds"),
        C("10", "diamonds"),
        C("K", "diamonds"),
        C("Q", "diamonds"),
        C("J", "diamonds"),
        C("9", "diamonds"),
        C("A", "clubs"),
        C("10", "clubs"),
        C("K", "clubs"),
        C("Q", "clubs"),
        C("J", "clubs"),
        C("9", "clubs"),
      ],
    ],
    scores: [0, 0],
    dealer: 3,
    currentPlayer: 0,
    currentHighBid: 19,
    highBidder: null,
    hasPassed: [false, false, false, false],
    trumpSuit: null,
    meldByPlayer: [0, 0, 0, 0],
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    countersWon: [0, 0],
    lastTrickWinner: null,
    ...overrides,
  };
}

/** Build a minimal playing-phase state. Trump = spades, P0 leads. */
function makePlayingState(overrides: Partial<PinochleState> = {}): PinochleState {
  return {
    phase: "playing",
    hands: [
      [C("A", "spades"), C("K", "hearts"), C("9", "clubs"), C("Q", "diamonds")],
      [C("10", "spades"), C("Q", "hearts"), C("9", "hearts"), C("J", "clubs")],
      [C("J", "spades"), C("A", "hearts"), C("10", "clubs"), C("K", "diamonds")],
      [C("K", "spades"), C("9", "spades"), C("J", "hearts"), C("A", "clubs")],
    ],
    scores: [0, 0],
    dealer: 3,
    currentPlayer: 0,
    currentHighBid: 25,
    highBidder: 0,
    hasPassed: [false, true, true, true],
    trumpSuit: "spades",
    meldByPlayer: [5, 0, 0, 0],
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    countersWon: [0, 0],
    lastTrickWinner: null,
    ...overrides,
  };
}

// ── calcMeld ──────────────────────────────────────────────────────────────────

describe("calcMeld()", () => {
  it("returns 0 for an empty hand", () => {
    expect(calcMeld([], "spades")).toBe(0);
  });

  it("scores a single run (A-10-K-Q-J of trump) as 15", () => {
    const hand = [
      C("A", "spades"),
      C("10", "spades"),
      C("K", "spades"),
      C("Q", "spades"),
      C("J", "spades"),
    ];
    expect(calcMeld(hand, "spades")).toBe(15);
  });

  it("scores a double run as 150", () => {
    const hand = [
      C("A", "spades"),
      C("A", "spades"),
      C("10", "spades"),
      C("10", "spades"),
      C("K", "spades"),
      C("K", "spades"),
      C("Q", "spades"),
      C("Q", "spades"),
      C("J", "spades"),
      C("J", "spades"),
    ];
    expect(calcMeld(hand, "spades")).toBe(150);
  });

  it("run does not double-count K+Q of trump as royal marriage", () => {
    // A single run contains one K+Q of trump; those should NOT also score as royal marriage
    const hand = [
      C("A", "spades"),
      C("10", "spades"),
      C("K", "spades"),
      C("Q", "spades"),
      C("J", "spades"),
    ];
    // Only run = 15, no additional marriage
    expect(calcMeld(hand, "spades")).toBe(15);
  });

  it("scores extra K+Q of trump (beyond run cards) as royal marriages", () => {
    // 2 K's, 2 Q's, 1 A, 1 10, 1 J → one run + one royal marriage leftover
    const hand = [
      C("A", "spades"),
      C("10", "spades"),
      C("K", "spades"),
      C("K", "spades"),
      C("Q", "spades"),
      C("Q", "spades"),
      C("J", "spades"),
    ];
    // run=15, extra royal marriage=4 → 19
    expect(calcMeld(hand, "spades")).toBe(19);
  });

  it("scores a common marriage (non-trump K+Q) as 2", () => {
    const hand = [C("K", "hearts"), C("Q", "hearts")];
    expect(calcMeld(hand, "spades")).toBe(2);
  });

  it("scores two common marriages of same non-trump suit as 4", () => {
    const hand = [C("K", "hearts"), C("K", "hearts"), C("Q", "hearts"), C("Q", "hearts")];
    expect(calcMeld(hand, "spades")).toBe(4);
  });

  it("scores aces around (one per suit) as 10", () => {
    const hand = [C("A", "spades"), C("A", "hearts"), C("A", "diamonds"), C("A", "clubs")];
    expect(calcMeld(hand, "spades")).toBe(10);
  });

  it("scores double aces around as 100", () => {
    const hand = [
      C("A", "spades"),
      C("A", "spades"),
      C("A", "hearts"),
      C("A", "hearts"),
      C("A", "diamonds"),
      C("A", "diamonds"),
      C("A", "clubs"),
      C("A", "clubs"),
    ];
    // 100 for double aces around; single aces around is subsumed
    expect(calcMeld(hand, "spades")).toBe(100);
  });

  it("scores kings around as 8", () => {
    const hand = [C("K", "spades"), C("K", "hearts"), C("K", "diamonds"), C("K", "clubs")];
    expect(calcMeld(hand, "spades")).toBe(8);
  });

  it("scores double kings around as 80", () => {
    const hand = [
      C("K", "spades"),
      C("K", "spades"),
      C("K", "hearts"),
      C("K", "hearts"),
      C("K", "diamonds"),
      C("K", "diamonds"),
      C("K", "clubs"),
      C("K", "clubs"),
    ];
    expect(calcMeld(hand, "spades")).toBe(80);
  });

  it("scores queens around as 6", () => {
    const hand = [C("Q", "spades"), C("Q", "hearts"), C("Q", "diamonds"), C("Q", "clubs")];
    expect(calcMeld(hand, "spades")).toBe(6);
  });

  it("scores double queens around as 60", () => {
    const hand = [
      C("Q", "spades"),
      C("Q", "spades"),
      C("Q", "hearts"),
      C("Q", "hearts"),
      C("Q", "diamonds"),
      C("Q", "diamonds"),
      C("Q", "clubs"),
      C("Q", "clubs"),
    ];
    expect(calcMeld(hand, "spades")).toBe(60);
  });

  it("scores jacks around as 4", () => {
    const hand = [C("J", "spades"), C("J", "hearts"), C("J", "diamonds"), C("J", "clubs")];
    expect(calcMeld(hand, "spades")).toBe(4);
  });

  it("scores double jacks around as 40", () => {
    const hand = [
      C("J", "spades"),
      C("J", "spades"),
      C("J", "hearts"),
      C("J", "hearts"),
      C("J", "diamonds"),
      C("J", "diamonds"),
      C("J", "clubs"),
      C("J", "clubs"),
    ];
    expect(calcMeld(hand, "spades")).toBe(40);
  });

  it("scores a single pinochle (J♦ + Q♠) as 4", () => {
    const hand = [C("J", "diamonds"), C("Q", "spades")];
    expect(calcMeld(hand, "hearts")).toBe(4);
  });

  it("scores a double pinochle as 30", () => {
    const hand = [C("J", "diamonds"), C("J", "diamonds"), C("Q", "spades"), C("Q", "spades")];
    expect(calcMeld(hand, "hearts")).toBe(30);
  });

  it("scores one nine of trump as 1", () => {
    const hand = [C("9", "spades")];
    expect(calcMeld(hand, "spades")).toBe(1);
  });

  it("scores two nines of trump as 2", () => {
    const hand = [C("9", "spades"), C("9", "spades")];
    expect(calcMeld(hand, "spades")).toBe(2);
  });

  it("does not score nine of non-trump as nine-of-trump meld", () => {
    const hand = [C("9", "hearts")];
    expect(calcMeld(hand, "spades")).toBe(0);
  });

  it("combines multiple meld types", () => {
    // Run(15) + aces around(10) + pinochle(4) + 9 of trump(1) = 30
    const hand = [
      C("A", "spades"),
      C("10", "spades"),
      C("K", "spades"),
      C("Q", "spades"),
      C("J", "spades"),
      C("A", "hearts"),
      C("A", "diamonds"),
      C("A", "clubs"),
      C("J", "diamonds"),
      C("9", "spades"),
    ];
    expect(calcMeld(hand, "spades")).toBe(30);
  });
});

// ── getValidPlayIndices ────────────────────────────────────────────────────────

describe("getValidPlayIndices()", () => {
  const trump: StandardCardSuit = "spades";

  it("allows any card when leading (ledSuit is null)", () => {
    const hand = [C("A", "spades"), C("K", "hearts"), C("9", "clubs")];
    const result = getValidPlayIndices(hand, [null, null, null, null], null, trump);
    expect(result).toEqual([0, 1, 2]);
  });

  it("must follow led suit when possible", () => {
    const hand = [C("9", "hearts"), C("K", "spades"), C("Q", "hearts")];
    // No cards in trick yet (bestStr=-1) so both hearts cards can head; K♠ excluded
    const trick: (PlayingCard | null)[] = [null, null, null, null];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    expect(result).toContain(0); // 9♥
    expect(result).toContain(2); // Q♥
    expect(result).not.toContain(1); // K♠ (trump, not led suit)
  });

  it("must head (beat best card) when following suit and possible", () => {
    // Led hearts; best card so far is J♥ (rank index 1, strength=1)
    const trick: (PlayingCard | null)[] = [C("J", "hearts"), null, null, null];
    // hand: 9♥ (weaker than J), A♥ (stronger), K♠ (trump, can't use—must follow)
    const hand = [C("9", "hearts"), C("A", "hearts"), C("K", "spades")];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    expect(result).toEqual([1]); // only A♥ can head
  });

  it("allows any suit card if none can head when following suit", () => {
    // Led hearts; best is A♥ which cannot be beaten
    const trick: (PlayingCard | null)[] = [C("A", "hearts"), null, null, null];
    const hand = [C("9", "hearts"), C("J", "hearts"), C("K", "spades")];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    // Must follow hearts but can't head — any hearts card ok
    expect(result).toContain(0);
    expect(result).toContain(1);
    expect(result).not.toContain(2); // spade not allowed
  });

  it("must play trump when can't follow suit", () => {
    const hand = [C("A", "spades"), C("K", "spades"), C("9", "clubs")];
    const trick: (PlayingCard | null)[] = [C("J", "hearts"), null, null, null];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    expect(result).toContain(0); // A♠ trump
    expect(result).toContain(1); // K♠ trump
    expect(result).not.toContain(2); // 9♣ off-suit
  });

  it("must head trump when can't follow suit and trump can beat existing trump", () => {
    // Trick has 9♠ (trump, strength = 100+0=100); hand has K♠ (100+3=103) and 9♠ (100+0)
    // No hearts in hand — player must trump, and can head with K♠
    const trick: (PlayingCard | null)[] = [C("9", "spades"), null, null, null];
    const hand = [C("9", "spades"), C("K", "spades")];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    expect(result).toEqual([1]); // only K♠ can head
  });

  it("allows any trump card if none can head the existing trump", () => {
    // Trick has A♠ (top trump); hand has 9♠, K♠ (both weaker)
    // No hearts in hand — player must trump but can't head
    const trick: (PlayingCard | null)[] = [C("A", "spades"), null, null, null];
    const hand = [C("9", "spades"), C("K", "spades")];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    expect(result).toContain(0); // 9♠
    expect(result).toContain(1); // K♠
  });

  it("allows any card when can't follow suit and has no trump", () => {
    const hand = [C("9", "clubs"), C("K", "diamonds")];
    const trick: (PlayingCard | null)[] = [C("J", "hearts"), null, null, null];
    const result = getValidPlayIndices(hand, trick, "hearts", trump);
    expect(result).toEqual([0, 1]);
  });
});

// ── start() ───────────────────────────────────────────────────────────────────

describe("pinochleLogic.start()", () => {
  it("deals 12 cards to each of 4 players", () => {
    const state = pinochleLogic.start(4);
    expect(state.hands).toHaveLength(4);
    for (const hand of state.hands) {
      expect(hand).toHaveLength(12);
    }
  });

  it("starts in bidding phase", () => {
    const state = pinochleLogic.start(4);
    expect(state.phase).toBe("bidding");
  });

  it("sets initial high bid to 19 (first valid bid is 20)", () => {
    const state = pinochleLogic.start(4);
    expect(state.currentHighBid).toBe(19);
  });

  it("starts with dealer=0, currentPlayer=1", () => {
    const state = pinochleLogic.start(4);
    expect(state.dealer).toBe(0);
    expect(state.currentPlayer).toBe(1);
  });
});

// ── Bidding phase ─────────────────────────────────────────────────────────────

describe("pinochleLogic.update() — bidding", () => {
  it("rejects invalid payload", () => {
    const state = makeBiddingState();
    expect(pinochleLogic.update(state, { type: "nonsense" }, 0)).toBeNull();
  });

  it("rejects a bid lower than or equal to currentHighBid", () => {
    const state = makeBiddingState({ currentHighBid: 25 });
    expect(pinochleLogic.update(state, { type: "bid", amount: 25 }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "bid", amount: 20 }, 0)).toBeNull();
  });

  it("rejects move from wrong player", () => {
    const state = makeBiddingState({ currentPlayer: 0 });
    expect(pinochleLogic.update(state, { type: "bid", amount: 20 }, 1)).toBeNull();
  });

  it("accepts a valid bid and advances to next non-passed player", () => {
    const state = makeBiddingState({ currentPlayer: 0 });
    const next = pinochleLogic.update(state, { type: "bid", amount: 20 }, 0);
    expect(next).not.toBeNull();
    expect(next!.currentHighBid).toBe(20);
    expect(next!.highBidder).toBe(0);
    expect(next!.currentPlayer).toBe(1);
    expect(next!.phase).toBe("bidding");
  });

  it("immediately wins bid when last non-passed player bids", () => {
    const state = makeBiddingState({
      currentPlayer: 3,
      hasPassed: [true, true, true, false],
      currentHighBid: 22,
    });
    const next = pinochleLogic.update(state, { type: "bid", amount: 23 }, 3);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("declareTrump");
    expect(next!.highBidder).toBe(3);
    expect(next!.currentHighBid).toBe(23);
    expect(next!.currentPlayer).toBe(3);
  });

  it("accepts pass and advances to next player", () => {
    const state = makeBiddingState({ currentPlayer: 0 });
    const next = pinochleLogic.update(state, { type: "pass" }, 0);
    expect(next).not.toBeNull();
    expect(next!.hasPassed[0]).toBe(true);
    expect(next!.currentPlayer).toBe(1);
    expect(next!.phase).toBe("bidding");
  });

  it("third pass ends bidding, last non-passed player wins", () => {
    // P0 bids 22. P1, P2, P3 all pass — 3rd pass (P3) triggers end
    const state = makeBiddingState({
      currentPlayer: 3,
      highBidder: 0,
      currentHighBid: 22,
      hasPassed: [false, true, true, false],
    });
    const next = pinochleLogic.update(state, { type: "pass" }, 3);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("declareTrump");
    expect(next!.highBidder).toBe(0);
    expect(next!.currentHighBid).toBe(22);
    expect(next!.currentPlayer).toBe(0);
  });

  it("third pass when nobody bid forces winner to 20", () => {
    // P0, P1, P2 all pass without bidding — P3 is last
    const state = makeBiddingState({
      currentPlayer: 2,
      highBidder: null,
      currentHighBid: 19,
      hasPassed: [true, true, false, false],
    });
    const next = pinochleLogic.update(state, { type: "pass" }, 2);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("declareTrump");
    expect(next!.highBidder).toBe(3);
    expect(next!.currentHighBid).toBe(20);
  });

  it("rejects pass from the last non-passed player", () => {
    const state = makeBiddingState({
      currentPlayer: 0,
      hasPassed: [false, true, true, true],
    });
    expect(pinochleLogic.update(state, { type: "pass" }, 0)).toBeNull();
  });

  it("rejects playCard/declareTrump moves during bidding", () => {
    const state = makeBiddingState();
    expect(pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "declareTrump", suit: "spades" }, 0)).toBeNull();
  });
});

// ── declareTrump phase ────────────────────────────────────────────────────────

describe("pinochleLogic.update() — declareTrump", () => {
  function makeDeclareTrumpState(overrides: Partial<PinochleState> = {}): PinochleState {
    return makeBiddingState({
      phase: "declareTrump",
      currentPlayer: 0,
      highBidder: 0,
      currentHighBid: 25,
      hasPassed: [false, true, true, true],
      ...overrides,
    });
  }

  it("rejects invalid payload", () => {
    const state = makeDeclareTrumpState();
    expect(pinochleLogic.update(state, { type: "nonsense" }, 0)).toBeNull();
  });

  it("rejects bid/pass/playCard moves", () => {
    const state = makeDeclareTrumpState();
    expect(pinochleLogic.update(state, { type: "bid", amount: 26 }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "pass" }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
  });

  it("rejects move from wrong player", () => {
    const state = makeDeclareTrumpState({ currentPlayer: 0 });
    expect(pinochleLogic.update(state, { type: "declareTrump", suit: "hearts" }, 1)).toBeNull();
  });

  it("transitions to playing phase with declared trump", () => {
    const state = makeDeclareTrumpState();
    const next = pinochleLogic.update(state, { type: "declareTrump", suit: "spades" }, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.trumpSuit).toBe("spades");
    expect(next!.currentPlayer).toBe(0); // high bidder leads
    expect(next!.trickLeader).toBe(0);
  });

  it("calculates meld for all players when trump is declared", () => {
    const state = makeDeclareTrumpState({
      hands: [
        [
          C("J", "diamonds"),
          C("Q", "spades"),
          C("9", "hearts"),
          C("K", "clubs"),
          C("Q", "clubs"),
          C("A", "hearts"),
          C("10", "hearts"),
          C("K", "hearts"),
          C("Q", "hearts"),
          C("J", "hearts"),
          C("A", "clubs"),
          C("9", "clubs"),
        ],
        Array(12).fill(C("9", "clubs")),
        Array(12).fill(C("9", "clubs")),
        Array(12).fill(C("9", "clubs")),
      ],
    });
    const next = pinochleLogic.update(state, { type: "declareTrump", suit: "hearts" }, 0);
    expect(next).not.toBeNull();
    // P0 has: run(15) + common marriage clubs(2) + pinochle(4) + 9 of trump(1) = 22
    expect(next!.meldByPlayer[0]).toBe(22);
    // P1 has 12×9♣ — no trump melds (trump=hearts), so meld = 0
    expect(next!.meldByPlayer[1]).toBe(0);
  });
});

// ── Playing phase ─────────────────────────────────────────────────────────────

describe("pinochleLogic.update() — playing", () => {
  it("rejects invalid payload", () => {
    const state = makePlayingState();
    expect(pinochleLogic.update(state, { type: "nonsense" }, 0)).toBeNull();
  });

  it("rejects bid/pass/declareTrump moves during playing", () => {
    const state = makePlayingState();
    expect(pinochleLogic.update(state, { type: "bid", amount: 30 }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "pass" }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "declareTrump", suit: "hearts" }, 0)).toBeNull();
  });

  it("rejects move from wrong player", () => {
    const state = makePlayingState({ currentPlayer: 0 });
    expect(pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 1)).toBeNull();
  });

  it("rejects an out-of-bounds hand index", () => {
    const state = makePlayingState();
    expect(pinochleLogic.update(state, { type: "playCard", handIndex: 99 }, 0)).toBeNull();
  });

  it("rejects a card that violates must-follow rules", () => {
    // Trick: P0 led J♥. P1 must follow hearts if able.
    const state = makePlayingState({
      currentPlayer: 1,
      currentTrick: [C("J", "hearts"), null, null, null],
      ledSuit: "hearts",
      trickLeader: 0,
      hands: [
        [C("A", "spades")],
        [C("Q", "hearts"), C("A", "spades")], // P1 has hearts — must follow
        [C("9", "spades")],
        [C("K", "spades")],
      ],
    });
    // index 1 is A♠ — off-suit, invalid when P1 has Q♥
    expect(pinochleLogic.update(state, { type: "playCard", handIndex: 1 }, 1)).toBeNull();
  });

  it("plays a card and advances to next player mid-trick", () => {
    const state = makePlayingState({ currentPlayer: 0 });
    const next = pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.currentTrick[0]).not.toBeNull();
    expect(next!.currentPlayer).toBe(1);
    expect(next!.hands[0]).toHaveLength(3); // 4 - 1 = 3
  });

  it("sets ledSuit to the played card's suit when leading", () => {
    const state = makePlayingState({ currentPlayer: 0 });
    // P0 plays A♠ (index 0)
    const next = pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next!.ledSuit).toBe("spades");
  });

  it("completes a trick and advances trickLeader to winner", () => {
    // Build a 4-card trick completion scenario: P3 plays last card
    const state = makePlayingState({
      currentPlayer: 3,
      trickLeader: 0,
      currentTrick: [C("A", "spades"), C("10", "spades"), C("J", "spades"), null],
      ledSuit: "spades",
      hands: [[], [], [], [C("K", "spades"), C("9", "spades")]],
      tricksWon: [0, 0, 0, 0],
      countersWon: [0, 0],
    });
    // P3 plays K♠ (index 0) — weaker than A♠, so P0 wins trick
    const next = pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    expect(next!.currentTrick).toEqual([null, null, null, null]);
    expect(next!.trickLeader).toBe(0); // A♠ (P0) is strongest
    expect(next!.currentPlayer).toBe(0);
    expect(next!.tricksWon[0]).toBe(1);
  });

  it("counts counters (A, 10, K) when trick is won", () => {
    const state = makePlayingState({
      currentPlayer: 3,
      trickLeader: 0,
      currentTrick: [C("A", "spades"), C("10", "spades"), C("J", "spades"), null],
      ledSuit: "spades",
      hands: [[], [], [], [C("K", "spades")]],
      countersWon: [0, 0],
    });
    // Trick has A♠, 10♠, K♠ → 3 counters. P0 wins (A♠ highest).
    const next = pinochleLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // Trick: A♠(counter) + 10♠(counter) + J♠(not) + K♠(counter) = 3 counters; P0 wins (team 0)
    expect(next!.countersWon[0]).toBe(3);
  });
});

// ── isDone ────────────────────────────────────────────────────────────────────

describe("pinochleLogic.isDone()", () => {
  it("returns false during bidding", () => {
    expect(pinochleLogic.isDone(makeBiddingState())).toBe(false);
  });

  it("returns false during playing", () => {
    expect(pinochleLogic.isDone(makePlayingState())).toBe(false);
  });

  it("returns true when phase is finished", () => {
    expect(pinochleLogic.isDone(makeBiddingState({ phase: "finished" }))).toBe(true);
  });
});

// ── viewAs ────────────────────────────────────────────────────────────────────

describe("pinochleLogic.viewAs()", () => {
  it("shows the player's own hand", () => {
    const state = makeBiddingState();
    const view = pinochleLogic.viewAs(state, 0);
    expect(view.myHand).toEqual(state.hands[0]);
  });

  it("returns empty hand for observer (playerIndex < 0)", () => {
    const state = makeBiddingState();
    const view = pinochleLogic.viewAs(state, -1);
    expect(view.myHand).toEqual([]);
  });

  it("includes hand counts for all players", () => {
    const state = makeBiddingState();
    const view = pinochleLogic.viewAs(state, 0);
    expect(view.handCounts).toEqual([12, 12, 12, 12]);
  });

  it("includes scores, phase, trump, and bid info", () => {
    const state = makePlayingState();
    const view = pinochleLogic.viewAs(state, 0);
    expect(view.phase).toBe("playing");
    expect(view.scores).toEqual([0, 0]);
    expect(view.trumpSuit).toBe("spades");
    expect(view.currentHighBid).toBe(25);
    expect(view.highBidder).toBe(0);
  });
});

// ── tagView ───────────────────────────────────────────────────────────────────

describe("pinochleLogic.tagView()", () => {
  it("wraps view with type pinochle", () => {
    const state = makeBiddingState();
    const view = pinochleLogic.viewAs(state, 0);
    const tagged = pinochleLogic.tagView(view);
    expect(tagged.type).toBe("pinochle");
    expect(tagged.view).toBe(view);
  });
});

// ── describeMove ──────────────────────────────────────────────────────────────

describe("pinochleLogic.describeMove()", () => {
  const prev = makeBiddingState();
  const next = makeBiddingState();

  it("describes a bid move", () => {
    const result = pinochleLogic.describeMove(prev, next, { type: "bid", amount: 22 }, 0);
    expect(result).toContain("bid");
    expect(result).toContain("22");
  });

  it("describes a pass move", () => {
    const result = pinochleLogic.describeMove(prev, next, { type: "pass" }, 0);
    expect(result).toContain("passed");
  });

  it("describes a declareTrump move", () => {
    const result = pinochleLogic.describeMove(
      prev,
      next,
      { type: "declareTrump", suit: "hearts" },
      0,
    );
    expect(result).toContain("hearts");
  });

  it("describes a playCard move with card name", () => {
    // P0's first card is A♠
    const result = pinochleLogic.describeMove(prev, next, { type: "playCard", handIndex: 0 }, 0);
    expect(result).toContain("A");
    expect(result).toContain("spades");
  });

  it("describes a playCard move with 'a card' when index is out of range", () => {
    const result = pinochleLogic.describeMove(prev, next, { type: "playCard", handIndex: 99 }, 0);
    expect(result).toContain("card");
  });

  it("returns unknown move description for invalid payload", () => {
    const result = pinochleLogic.describeMove(prev, next, { type: "bogus" }, 0);
    expect(result).toContain("unknown");
  });
});

// ── Scoring / game end ────────────────────────────────────────────────────────

describe("pinochle scoring via complete trick sequence", () => {
  it("declaring team makes their bid — both teams score", () => {
    // Set up 12th trick: P0 already played A♠, P1/P2 played 9♣/9♥, P3 plays last
    // team0 meld=18, countersWon=[10,10], then A♠ in trick = 1 counter for team0
    // After trick: countersWon[0]=11, lastTrickWinner=0 → +1 last trick → counters[0]=12
    // declTotal = meld(18)+counters(12) = 30 ≥ bid(20) → team0 scores 30 → 0+30=30
    // team1: meld(0)+counters(10) = 10 → 0+10=10
    const finalState: PinochleState = {
      phase: "playing",
      hands: [[], [], [], [C("9", "diamonds")]],
      scores: [0, 0],
      dealer: 3,
      currentPlayer: 3,
      currentHighBid: 20,
      highBidder: 0,
      hasPassed: [false, true, true, true],
      trumpSuit: "spades",
      meldByPlayer: [10, 0, 8, 0],
      trickLeader: 0,
      currentTrick: [C("A", "spades"), C("9", "clubs"), C("9", "hearts"), null],
      ledSuit: "spades",
      tricksWon: [3, 3, 3, 2],
      countersWon: [10, 10],
      lastTrickWinner: null,
    };

    const result = pinochleLogic.update(finalState, { type: "playCard", handIndex: 0 }, 3)!;
    expect(result).not.toBeNull();
    // New round started (scores < 200)
    expect(result.phase).toBe("bidding");
    expect(result.scores[0]).toBe(30);
    expect(result.scores[1]).toBe(10);
  });

  it("declaring team set back when they fail to make bid", () => {
    // team0 bid=20, meld=0, countersWon=[0,20]; trick has A♣ already played by P0
    // P3 plays last card. P0 wins trick (A♣ is highest). countersWon[0]+=1 → [1,20]
    // lastTrickWinner=0 → counters[0]++ → [2,20]
    // declTrickPts=2, declTotal=0+2=2 < bid(20) → set back → 50-20=30
    // team1: meld(10)+counters(20)=30 → 30+30=60
    const finalState: PinochleState = {
      phase: "playing",
      hands: [[], [], [], [C("9", "diamonds")]],
      scores: [50, 30],
      dealer: 3,
      currentPlayer: 3,
      currentHighBid: 20,
      highBidder: 0,
      hasPassed: [false, true, true, true],
      trumpSuit: "spades",
      meldByPlayer: [0, 5, 0, 5],
      trickLeader: 0,
      currentTrick: [C("A", "clubs"), C("9", "clubs"), C("9", "hearts"), null],
      ledSuit: "clubs",
      tricksWon: [0, 3, 0, 8],
      countersWon: [0, 20],
      lastTrickWinner: null,
    };

    const result = pinochleLogic.update(finalState, { type: "playCard", handIndex: 0 }, 3)!;
    expect(result.scores[0]).toBe(30); // set back: 50-20=30
    expect(result.scores[1]).toBe(60); // 30 + meld(10)+counters(20) = 60
  });

  it("game ends when a team reaches 200", () => {
    // P3 plays the last card completing the 12th trick
    // A♠ in trick → P0 wins (team0). Counters: A♠+K♥=2. countersWon[0]+=2 → 17
    // lastTrickWinner=0 → counters[0]++ → 18
    // team0: meld(20)+counters(18)=38 ≥ bid(20) → scores 38 → 180+38=218 ≥ 200 → finished
    const finalState: PinochleState = {
      phase: "playing",
      hands: [[], [], [], [C("9", "diamonds")]],
      scores: [180, 50],
      dealer: 3,
      currentPlayer: 3,
      currentHighBid: 20,
      highBidder: 0,
      hasPassed: [false, true, true, true],
      trumpSuit: "spades",
      meldByPlayer: [10, 0, 10, 0],
      trickLeader: 0,
      currentTrick: [C("A", "spades"), C("9", "clubs"), C("K", "hearts"), null],
      ledSuit: "spades",
      tricksWon: [3, 2, 3, 3],
      countersWon: [15, 10],
      lastTrickWinner: null,
    };

    const result = pinochleLogic.update(finalState, { type: "playCard", handIndex: 0 }, 3)!;
    expect(result.phase).toBe("finished");
    expect(result.scores[0]).toBeGreaterThanOrEqual(200);
  });

  it("ties at 200 and continues with another round", () => {
    const finalState: PinochleState = {
      phase: "playing",
      hands: [[], [], [], [C("9", "diamonds")]],
      scores: [175, 178],
      dealer: 3,
      currentPlayer: 3,
      currentHighBid: 20,
      highBidder: 0,
      hasPassed: [false, true, true, true],
      trumpSuit: "spades",
      meldByPlayer: [8, 3, 8, 3],
      trickLeader: 0,
      currentTrick: [C("A", "spades"), C("9", "clubs"), C("9", "hearts"), null],
      ledSuit: "spades",
      tricksWon: [3, 2, 3, 3],
      countersWon: [7, 16],
      lastTrickWinner: null,
    };

    const result = pinochleLogic.update(finalState, { type: "playCard", handIndex: 0 }, 3)!;
    expect(result).not.toBeNull();
    // Both teams reach 200; exact tie → new round
    expect(result.phase).toBe("bidding");
    expect(result.scores[0]).toBe(200);
    expect(result.scores[1]).toBe(200);
  });
});

// ── rejects moves in finished state ──────────────────────────────────────────

describe("pinochleLogic.update() — finished state", () => {
  it("rejects all moves when game is finished", () => {
    const state = makeBiddingState({ phase: "finished" });
    expect(pinochleLogic.update(state, { type: "bid", amount: 20 }, 0)).toBeNull();
    expect(pinochleLogic.update(state, { type: "pass" }, 0)).toBeNull();
  });
});
