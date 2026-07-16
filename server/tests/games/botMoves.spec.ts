import { afterEach, describe, expect, it, vi } from "vitest";
import { botMoveGenerators } from "../../src/games/botMoves.ts";
import type {
  PlayingCard,
  CrazyEightsState,
  SwitchState,
  NimState,
  GuessState,
} from "@shufflr/shared";

afterEach(() => vi.restoreAllMocks());

// ── helpers ───────────────────────────────────────────────────────────────────

function card(rank: PlayingCard["rank"], suit: PlayingCard["suit"]): PlayingCard {
  return { rank, suit };
}

/** Control Math.random so pick() / floor(random*n)+1 are deterministic. */
function mockRandom(value: number) {
  return vi.spyOn(Math, "random").mockReturnValue(value);
}

// ── Nim ───────────────────────────────────────────────────────────────────────

describe("nim bot", () => {
  it("always returns 1 when only 1 token remains", () => {
    for (let i = 0; i < 10; i++) {
      expect(botMoveGenerators.nim({ remaining: 1, nextPlayer: 0 } as NimState)).toBe(1);
    }
  });

  it("returns 1 with random = 0", () => {
    mockRandom(0);
    expect(botMoveGenerators.nim({ remaining: 5, nextPlayer: 0 } as NimState)).toBe(1);
  });

  it("returns 3 (max) with random ≈ 1 and remaining ≥ 3", () => {
    mockRandom(0.999);
    expect(botMoveGenerators.nim({ remaining: 5, nextPlayer: 0 } as NimState)).toBe(3);
  });

  it("caps the take at 3 even when many tokens remain", () => {
    for (let i = 0; i < 20; i++) {
      const move = botMoveGenerators.nim({ remaining: 21, nextPlayer: 0 } as NimState);
      expect(move).toBeGreaterThanOrEqual(1);
      expect(move).toBeLessThanOrEqual(3);
    }
  });

  it("respects remaining when fewer than 3 tokens are left", () => {
    for (let i = 0; i < 20; i++) {
      const move = botMoveGenerators.nim({ remaining: 2, nextPlayer: 0 } as NimState);
      expect(move).toBeGreaterThanOrEqual(1);
      expect(move).toBeLessThanOrEqual(2);
    }
  });

  it("never returns 0 or a negative number", () => {
    for (let i = 0; i < 20; i++) {
      expect(botMoveGenerators.nim({ remaining: 5, nextPlayer: 0 } as NimState)).toBeGreaterThan(0);
    }
  });
});

// ── Guess ─────────────────────────────────────────────────────────────────────

describe("guess bot", () => {
  const state: GuessState = { secret: 50, guesses: [null] };

  it("always returns a number between 1 and 100", () => {
    for (let i = 0; i < 30; i++) {
      const move = botMoveGenerators.guess(state) as number;
      expect(move).toBeGreaterThanOrEqual(1);
      expect(move).toBeLessThanOrEqual(100);
    }
  });

  it("returns 1 with random = 0", () => {
    mockRandom(0);
    expect(botMoveGenerators.guess(state)).toBe(1);
  });

  it("returns 100 with random ≈ 1", () => {
    mockRandom(0.999);
    expect(botMoveGenerators.guess(state)).toBe(100);
  });

  it("ignores the game state (state-independent random)", () => {
    mockRandom(0);
    const a = botMoveGenerators.guess({ secret: 1, guesses: [] } as GuessState);
    const b = botMoveGenerators.guess({ secret: 99, guesses: [50, 50] } as GuessState);
    expect(a).toBe(b);
  });
});

// ── Crazy Eights ──────────────────────────────────────────────────────────────

describe("crazyEights bot", () => {
  function makeState(
    hand: PlayingCard[],
    topCard: PlayingCard,
    activeSuit: CrazyEightsState["activeSuit"],
  ): CrazyEightsState {
    return {
      hands: [hand],
      drawPile: [],
      discardPile: [topCard],
      currentPlayer: 0,
      activeSuit,
      winner: null,
    };
  }

  it("returns { type: 'draw' } when no card in hand is playable", () => {
    // activeSuit=clubs, top=7♦ — hand has no clubs, no 7s, no 8s
    const state = makeState(
      [card("5", "hearts"), card("K", "spades"), card("J", "diamonds")],
      card("7", "diamonds"),
      "clubs",
    );
    expect(botMoveGenerators.crazyEights(state)).toStrictEqual({ type: "draw" });
  });

  it("plays an 8 and includes a declaredSuit", () => {
    // 8 is always playable regardless of suit or rank
    const state = makeState([card("8", "spades")], card("7", "diamonds"), "clubs");
    const move = botMoveGenerators.crazyEights(state) as {
      type: string;
      handIndex: number;
      declaredSuit?: string;
    };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
    expect(["clubs", "diamonds", "hearts", "spades"]).toContain(move.declaredSuit);
  });

  it("plays a matching-suit card without a declaredSuit", () => {
    // 5♣ matches activeSuit=clubs
    const state = makeState([card("5", "clubs")], card("7", "diamonds"), "clubs");
    const move = botMoveGenerators.crazyEights(state) as Record<string, unknown>;
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
    expect(move.declaredSuit).toBeUndefined();
  });

  it("plays a matching-rank card without a declaredSuit", () => {
    // 7♠ matches top rank 7♦
    const state = makeState([card("7", "spades")], card("7", "diamonds"), "clubs");
    const move = botMoveGenerators.crazyEights(state) as Record<string, unknown>;
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
    expect(move.declaredSuit).toBeUndefined();
  });

  it("only plays a playable card when multiple cards are in hand", () => {
    // Hand: [5♥ (unplayable), 7♠ (matches rank), K♦ (unplayable)]
    // top=7♦, activeSuit=clubs
    const state = makeState(
      [card("5", "hearts"), card("7", "spades"), card("K", "diamonds")],
      card("7", "diamonds"),
      "clubs",
    );
    const move = botMoveGenerators.crazyEights(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(1); // only the 7♠ at index 1 is playable
  });

  it("picks the first playable card when random = 0", () => {
    mockRandom(0);
    const state = makeState(
      [card("7", "spades"), card("7", "hearts")],
      card("7", "diamonds"),
      "clubs",
    );
    const move = botMoveGenerators.crazyEights(state) as { handIndex: number };
    expect(move.handIndex).toBe(0);
  });

  it("picks the last playable card when random ≈ 1", () => {
    mockRandom(0.999);
    const state = makeState(
      [card("7", "spades"), card("7", "hearts")],
      card("7", "diamonds"),
      "clubs",
    );
    const move = botMoveGenerators.crazyEights(state) as { handIndex: number };
    expect(move.handIndex).toBe(1);
  });
});

// ── Switch ────────────────────────────────────────────────────────────────────

describe("switch bot", () => {
  function makeState(
    hand: PlayingCard[],
    topCard: PlayingCard,
    activeSuit: SwitchState["activeSuit"],
    pendingDraw?: SwitchState["pendingDraw"],
  ): SwitchState {
    return {
      hands: [hand],
      drawPile: [],
      discardPile: [topCard],
      currentPlayer: 0,
      activeSuit,
      direction: 1,
      winner: null,
      pendingDraw: pendingDraw ?? null,
    };
  }

  it("returns { type: 'draw' } when no card is playable", () => {
    // activeSuit=clubs, top=5♦ — hand has no clubs, no 5s, no Aces
    const state = makeState(
      [card("3", "hearts"), card("K", "hearts")],
      card("5", "diamonds"),
      "clubs",
    );
    expect(botMoveGenerators.switch(state)).toStrictEqual({ type: "draw" });
  });

  it("plays a matching-suit card and includes no declaredSuit", () => {
    const state = makeState([card("9", "clubs")], card("5", "diamonds"), "clubs");
    const move = botMoveGenerators.switch(state) as Record<string, unknown>;
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
    expect(move.declaredSuit).toBeUndefined();
  });

  it("plays a matching-rank card and includes no declaredSuit", () => {
    const state = makeState([card("5", "spades")], card("5", "diamonds"), "clubs");
    const move = botMoveGenerators.switch(state) as Record<string, unknown>;
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
    expect(move.declaredSuit).toBeUndefined();
  });

  it("plays an Ace and includes a declaredSuit", () => {
    const state = makeState([card("A", "spades")], card("5", "diamonds"), "clubs");
    const move = botMoveGenerators.switch(state) as Record<string, unknown>;
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
    expect(["clubs", "diamonds", "hearts", "spades"]).toContain(move.declaredSuit);
  });

  it("when pendingDraw is draw2, only plays a 2 from hand", () => {
    const state = makeState(
      [card("2", "spades"), card("9", "clubs")],
      card("2", "diamonds"),
      "clubs",
      { type: "draw2", count: 2 },
    );
    mockRandom(0);
    const move = botMoveGenerators.switch(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0); // only the 2♠ at index 0 is legal
  });

  it("draws when pendingDraw is draw2 and hand has no 2s", () => {
    const state = makeState(
      [card("9", "clubs"), card("K", "hearts")],
      card("2", "diamonds"),
      "clubs",
      { type: "draw2", count: 2 },
    );
    expect(botMoveGenerators.switch(state)).toStrictEqual({ type: "draw" });
  });

  it("when pendingDraw is blackJack, plays a black Jack", () => {
    const state = makeState(
      [card("J", "spades"), card("9", "clubs")],
      card("J", "clubs"),
      "clubs",
      { type: "blackJack", count: 5 },
    );
    mockRandom(0);
    const move = botMoveGenerators.switch(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0); // J♠ is a black Jack
  });

  it("when pendingDraw is blackJack, also plays a red Jack (cancels)", () => {
    const state = makeState(
      [card("J", "hearts"), card("9", "clubs")],
      card("J", "spades"),
      "spades",
      { type: "blackJack", count: 5 },
    );
    mockRandom(0);
    const move = botMoveGenerators.switch(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0); // J♥ is a red Jack
  });

  it("draws when pendingDraw is blackJack and hand has no Jacks", () => {
    const state = makeState(
      [card("9", "clubs"), card("K", "hearts")],
      card("J", "spades"),
      "spades",
      { type: "blackJack", count: 5 },
    );
    expect(botMoveGenerators.switch(state)).toStrictEqual({ type: "draw" });
  });
});

// ── President ─────────────────────────────────────────────────────────────────

describe("president bot — trading phase", () => {
  const requestableRanks = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

  function tradingState(tradeStep: string, hand: PlayingCard[]) {
    return {
      phase: "trading",
      tradeStep,
      hands: [hand],
      currentPlayer: 0,
      roles: null,
      mustLeadThreeOfClubs: false,
      trickTopRank: null,
      trickSize: 1,
      round: 0,
      totalRounds: 3,
      finishOrder: [],
    };
  }

  it("presidentRequesting returns a requestCard with a valid rank", () => {
    const state = tradingState("presidentRequesting", [card("3", "clubs")]);
    const move = botMoveGenerators.president(state) as { type: string; rank: string };
    expect(move.type).toBe("requestCard");
    expect(requestableRanks).toContain(move.rank);
  });

  it("vpRequesting returns a requestCard with a valid rank", () => {
    const state = tradingState("vpRequesting", [card("3", "clubs")]);
    const move = botMoveGenerators.president(state) as { type: string; rank: string };
    expect(move.type).toBe("requestCard");
    expect(requestableRanks).toContain(move.rank);
  });

  it("presidentReturning returns a returnCard with a valid hand index", () => {
    const hand = [card("3", "clubs"), card("4", "diamonds"), card("5", "hearts")];
    const state = tradingState("presidentReturning", hand);
    const move = botMoveGenerators.president(state) as { type: string; handIndex: number };
    expect(move.type).toBe("returnCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });

  it("vpReturning returns a returnCard with a valid hand index", () => {
    const hand = [card("A", "spades"), card("K", "hearts")];
    const state = tradingState("vpReturning", hand);
    const move = botMoveGenerators.president(state) as { type: string; handIndex: number };
    expect(move.type).toBe("returnCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });
});

describe("president bot — playing phase", () => {
  function playingState(hand: PlayingCard[], extras: Record<string, unknown> = {}) {
    return {
      phase: "playing",
      tradeStep: null,
      hands: [hand],
      currentPlayer: 0,
      roles: null,
      mustLeadThreeOfClubs: false,
      trickTopRank: null,
      trickSize: 1,
      round: 0,
      totalRounds: 3,
      finishOrder: [],
      ...extras,
    };
  }

  it("leads the 3 of clubs when mustLeadThreeOfClubs is true and it is in hand", () => {
    const hand = [card("5", "spades"), card("3", "clubs"), card("K", "hearts")];
    const state = playingState(hand, { mustLeadThreeOfClubs: true });
    const move = botMoveGenerators.president(state) as { type: string; handIndices: number[] };
    expect(move.type).toBe("playCards");
    expect(move.handIndices).toContain(1); // 3♣ is at index 1
  });

  it("plays a single card when leading (trickTopRank = null)", () => {
    const hand = [card("5", "spades"), card("K", "hearts")];
    const state = playingState(hand, { trickTopRank: null });
    const move = botMoveGenerators.president(state) as { type: string; handIndices: number[] };
    expect(move.type).toBe("playCards");
    expect(move.handIndices).toHaveLength(1);
    expect(move.handIndices[0]).toBeGreaterThanOrEqual(0);
    expect(move.handIndices[0]).toBeLessThan(hand.length);
  });

  it("passes when leading with only a Joker card", () => {
    // byRank skips JOKERs; no non-joker ranks → pass
    const hand = [card("JOKER", "joker")];
    const state = playingState(hand, { trickTopRank: null });
    expect(botMoveGenerators.president(state)).toStrictEqual({ type: "pass" });
  });

  it("plays a valid higher card when following", () => {
    // trickTopRank="5" (value=2), hand has "7" (value=4 > 2) and "3" (value=0 < 2)
    const hand = [card("3", "spades"), card("7", "hearts")];
    const state = playingState(hand, { trickTopRank: "5", trickSize: 1 });
    const move = botMoveGenerators.president(state) as { type: string; handIndices: number[] };
    expect(move.type).toBe("playCards");
    expect(move.handIndices).toContain(1); // 7♥ at index 1 beats rank 5
  });

  it("plays a 2 as a wild card when following (2 always beats everything)", () => {
    const hand = [card("2", "spades"), card("3", "hearts")];
    const state = playingState(hand, { trickTopRank: "A", trickSize: 1 });
    mockRandom(0);
    const move = botMoveGenerators.president(state) as { type: string; handIndices: number[] };
    expect(move.type).toBe("playCards");
    expect(move.handIndices).toContain(0); // 2♠ is the wild card
  });

  it("passes when no card in hand beats the trick top rank", () => {
    // trickTopRank="K" (value=10), hand has only low cards with no 2s
    const hand = [card("3", "spades"), card("4", "clubs")];
    const state = playingState(hand, { trickTopRank: "K", trickSize: 1 });
    expect(botMoveGenerators.president(state)).toStrictEqual({ type: "pass" });
  });
});

// ── Euchre ────────────────────────────────────────────────────────────────────

describe("euchre bot", () => {
  function makeEuchreState(
    phase: string,
    hand: PlayingCard[],
    extras: Record<string, unknown> = {},
  ) {
    return {
      phase,
      hands: [hand],
      currentPlayer: 0,
      dealer: 0,
      scores: [0, 0],
      upCard: null,
      trump: null,
      maker: null,
      tricks: [[], [], [], []],
      tricksTaken: [0, 0, 0, 0],
      currentTrick: [],
      leadPlayer: 0,
      ledSuit: null,
      trumpSuit: null,
      options: {},
      ...extras,
    };
  }

  // bidding1 ──────────────────────────────────────────────────────────────────

  it("orders up when hand has 3+ cards of the up-card suit (bidding1)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "hearts"),
      card("10", "hearts"),
      card("A", "diamonds"),
      card("3", "clubs"),
    ];
    const state = makeEuchreState("bidding1", hand, { upCard: card("J", "hearts") });
    expect(botMoveGenerators.euchre(state)).toStrictEqual({ type: "orderUp" });
  });

  it("passes when hand has fewer than 3 cards of the up-card suit (bidding1)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "diamonds"),
      card("J", "clubs"),
      card("A", "hearts"),
      card("10", "diamonds"),
    ];
    const state = makeEuchreState("bidding1", hand, { upCard: card("J", "spades") });
    expect(botMoveGenerators.euchre(state)).toStrictEqual({ type: "pass" });
  });

  // discarding ────────────────────────────────────────────────────────────────

  it("discards a valid hand index (discarding phase)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "diamonds"),
      card("J", "clubs"),
      card("A", "hearts"),
      card("10", "diamonds"),
      card("9", "spades"),
    ];
    const state = makeEuchreState("discarding", hand);
    const move = botMoveGenerators.euchre(state) as { type: string; handIndex: number };
    expect(move.type).toBe("discard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });

  // bidding2 ──────────────────────────────────────────────────────────────────

  it("calls a strong suit when hand has 3+ of that suit (bidding2)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "hearts"),
      card("10", "hearts"),
      card("A", "diamonds"),
      card("3", "diamonds"),
    ];
    // upCard turned down was spades — validSuits = clubs, diamonds, hearts
    const state = makeEuchreState("bidding2", hand, { upCard: card("J", "spades") });
    const move = botMoveGenerators.euchre(state) as { type: string; suit: string };
    expect(move.type).toBe("callSuit");
    expect(move.suit).toBe("hearts");
  });

  it("dealer is forced to call when no strong suit and noStickTheDealer is off (bidding2)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "diamonds"),
      card("J", "clubs"),
      card("A", "hearts"),
      card("10", "diamonds"),
    ];
    const state = makeEuchreState("bidding2", hand, {
      currentPlayer: 0,
      dealer: 0,
      upCard: card("J", "spades"),
      options: {},
    });
    const move = botMoveGenerators.euchre(state) as { type: string; suit: string };
    expect(move.type).toBe("callSuit");
    expect(["clubs", "diamonds", "hearts"]).toContain(move.suit); // excludes spades (turned down)
  });

  it("non-dealer passes when no strong suit (bidding2)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "diamonds"),
      card("J", "clubs"),
      card("A", "hearts"),
      card("10", "diamonds"),
    ];
    // currentPlayer must be 0 to match hands[0]; dealer=1 so this player is not the dealer
    const state = makeEuchreState("bidding2", hand, {
      currentPlayer: 0,
      dealer: 1,
      upCard: card("J", "spades"),
    });
    expect(botMoveGenerators.euchre(state)).toStrictEqual({ type: "pass" });
  });

  it("passes when noStickTheDealer is enabled and dealer has no strong suit (bidding2)", () => {
    const hand = [
      card("K", "hearts"),
      card("Q", "diamonds"),
      card("J", "clubs"),
      card("A", "hearts"),
      card("10", "diamonds"),
    ];
    const state = makeEuchreState("bidding2", hand, {
      currentPlayer: 0,
      dealer: 0,
      upCard: card("J", "spades"),
      options: { noStickTheDealer: true },
    });
    expect(botMoveGenerators.euchre(state)).toStrictEqual({ type: "pass" });
  });

  // playing ───────────────────────────────────────────────────────────────────

  it("leads any card when no suit is led yet (playing)", () => {
    const hand = [card("K", "hearts"), card("Q", "diamonds")];
    const state = makeEuchreState("playing", hand, { ledSuit: null, trumpSuit: "spades" });
    const move = botMoveGenerators.euchre(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });

  it("must follow led suit when able (playing)", () => {
    // ledSuit=hearts, hand has K♥ (must play) and Q♦ (cannot play)
    const hand = [card("K", "hearts"), card("Q", "diamonds")];
    const state = makeEuchreState("playing", hand, {
      ledSuit: "hearts",
      trumpSuit: "spades",
    });
    const move = botMoveGenerators.euchre(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0); // K♥ is the only legal card
  });

  it("can play any card when unable to follow led suit (playing)", () => {
    // ledSuit=hearts, hand has only diamonds — any card is legal
    const hand = [card("K", "diamonds"), card("Q", "diamonds")];
    const state = makeEuchreState("playing", hand, {
      ledSuit: "hearts",
      trumpSuit: "spades",
    });
    const move = botMoveGenerators.euchre(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });
});

// ── Gin Rummy ─────────────────────────────────────────────────────────────────

describe("ginRummy bot", () => {
  function makeGinState(
    phase: "draw" | "discard",
    hand: PlayingCard[],
    discardPile: PlayingCard[],
    drewFromDiscard = false,
  ) {
    return {
      phase,
      hands: [hand],
      drawPile: [card("2", "clubs")],
      discardPile,
      currentPlayer: 0,
      scores: [0, 0] as [number, number],
      dealer: 0,
      drewFromDiscard,
    };
  }

  // draw phase ────────────────────────────────────────────────────────────────

  it("draws from stock when discard pile is empty (draw phase)", () => {
    const hand = [
      card("K", "spades"),
      card("Q", "hearts"),
      card("J", "diamonds"),
      card("10", "clubs"),
      card("9", "spades"),
      card("8", "hearts"),
      card("7", "diamonds"),
      card("6", "clubs"),
      card("5", "spades"),
      card("4", "hearts"),
    ];
    const state = makeGinState("draw", hand, []);
    expect(botMoveGenerators.ginRummy(state)).toStrictEqual({ type: "drawStock" });
  });

  it("draws from discard when taking the top card reduces deadwood (draw phase)", () => {
    // Hand: A♠2♠ + 4♥5♥6♥ + 7♦8♦9♦ + K♣Q♠ — deadwood = A(1)+2(2)+K(10)+Q(10)=23
    // discardTop = 3♠ → completes A♠2♠3♠ run; after removing K♣ deadwood drops to ~10
    const hand = [
      card("A", "spades"),
      card("2", "spades"),
      card("4", "hearts"),
      card("5", "hearts"),
      card("6", "hearts"),
      card("7", "diamonds"),
      card("8", "diamonds"),
      card("9", "diamonds"),
      card("K", "clubs"),
      card("Q", "spades"),
    ];
    const state = makeGinState("draw", hand, [card("3", "spades")]);
    expect(botMoveGenerators.ginRummy(state)).toStrictEqual({ type: "drawDiscard" });
  });

  it("draws from stock when discard top does not improve deadwood (draw phase)", () => {
    // Pure runs hand — deadwood is minimal; taking a high unrelated card can't improve
    // A♠2♠3♠ + 4♥5♥6♥ + 7♦8♦9♦ + 10♣ (1 deadwood card, value 10)
    // discardTop = K♠ (value 10) — no meld improvement; replacing 10♣ with K♠ is equal
    // but trial without any of the melded cards would create more deadwood → no improvement
    const hand = [
      card("A", "spades"),
      card("2", "spades"),
      card("3", "spades"),
      card("4", "hearts"),
      card("5", "hearts"),
      card("6", "hearts"),
      card("7", "diamonds"),
      card("8", "diamonds"),
      card("9", "diamonds"),
      card("10", "clubs"),
    ];
    const state = makeGinState("draw", hand, [card("K", "spades")]);
    // Adding K♠ and removing any melded card increases deadwood; no improvement → drawStock
    expect(botMoveGenerators.ginRummy(state)).toStrictEqual({ type: "drawStock" });
  });

  // discard phase ─────────────────────────────────────────────────────────────

  it("discards a card when deadwood after best discard exceeds 10 (discard phase)", () => {
    // 11 unmatched high cards — deadwood stays well above 10 after any discard
    const hand = [
      card("K", "spades"),
      card("Q", "hearts"),
      card("J", "diamonds"),
      card("10", "clubs"),
      card("9", "spades"),
      card("8", "hearts"),
      card("7", "diamonds"),
      card("6", "clubs"),
      card("5", "spades"),
      card("4", "hearts"),
      card("3", "diamonds"),
    ];
    const state = makeGinState("discard", hand, []);
    const move = botMoveGenerators.ginRummy(state) as { type: string; handIndex: number };
    expect(move.type).toBe("discard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });

  it("knocks when deadwood after best discard is ≤ 10 (discard phase)", () => {
    // 9 cards in 3 runs + 2 low unmatched (A♣ = 1, A♥ = 1): discard one → deadwood = 1 ≤ 10
    const hand = [
      card("A", "spades"),
      card("2", "spades"),
      card("3", "spades"),
      card("4", "hearts"),
      card("5", "hearts"),
      card("6", "hearts"),
      card("7", "diamonds"),
      card("8", "diamonds"),
      card("9", "diamonds"),
      card("A", "clubs"),
      card("A", "hearts"),
    ];
    const state = makeGinState("discard", hand, []);
    const move = botMoveGenerators.ginRummy(state) as { type: string; handIndex: number };
    expect(move.type).toBe("knock");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(hand.length);
  });

  it("does not discard the card drawn from the discard pile (last index) when drewFromDiscard=true", () => {
    // Runs + last card is K♣ (high value) drawn from discard — cannot discard index 10
    const hand = [
      card("A", "spades"),
      card("2", "spades"),
      card("3", "spades"),
      card("A", "hearts"),
      card("2", "hearts"),
      card("3", "hearts"),
      card("A", "diamonds"),
      card("2", "diamonds"),
      card("3", "diamonds"),
      card("A", "clubs"),
      card("K", "clubs"), // K♣ at index 10 = drew from discard
    ];
    const state = makeGinState("discard", hand, [], true);
    const move = botMoveGenerators.ginRummy(state) as { type: string; handIndex: number };
    expect(move.handIndex).not.toBe(hand.length - 1);
  });

  it("returns the best discard index (minimises remaining deadwood)", () => {
    // 9 melded cards + K♦ (10) + 2♣ (2). Best discard = K♦ (index 9), leaving deadwood = 2
    const hand = [
      card("A", "spades"),
      card("2", "spades"),
      card("3", "spades"),
      card("4", "hearts"),
      card("5", "hearts"),
      card("6", "hearts"),
      card("7", "diamonds"),
      card("8", "diamonds"),
      card("9", "diamonds"),
      card("K", "diamonds"),
      card("2", "clubs"),
    ];
    const state = makeGinState("discard", hand, []);
    const move = botMoveGenerators.ginRummy(state) as { type: string; handIndex: number };
    // Best discard is K♦ (index 9) since it has highest deadwood value
    expect(move.handIndex).toBe(9);
  });
});
