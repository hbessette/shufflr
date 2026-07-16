import { afterEach, describe, expect, it, vi } from "vitest";
import { botMoveGenerators } from "../../src/games/botMoves.ts";
import type { PinochleState, PlayingCard } from "@shufflr/shared";

afterEach(() => vi.restoreAllMocks());

const pinochleBotMove = botMoveGenerators.pinochle;

function card(rank: PlayingCard["rank"], suit: PlayingCard["suit"]): PlayingCard {
  return { rank, suit };
}

/** Minimal base state shared across tests. */
function baseState(overrides: Partial<PinochleState> = {}): PinochleState {
  return {
    phase: "bidding",
    hands: [[], [], [], []],
    scores: [0, 0],
    dealer: 0,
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

// ── Bidding phase ─────────────────────────────────────────────────────────────

describe("pinochle bot — bidding phase", () => {
  it("is forced to bid when only one player has not passed (nonPassed <= 1)", () => {
    // Three players have passed, currentPlayer is the only one remaining
    const state = baseState({
      currentPlayer: 0,
      currentHighBid: 24,
      highBidder: 1,
      hasPassed: [false, true, true, true],
      hands: [[card("9", "clubs"), card("J", "diamonds")], [], [], []],
    });
    const move = pinochleBotMove(state) as { type: string; amount: number };
    expect(move.type).toBe("bid");
    // Must be at least currentHighBid + 1 = 25
    expect(move.amount).toBeGreaterThanOrEqual(25);
  });

  it("bids 20 when hand has 4+ high cards (A/10) and no one has bid yet", () => {
    const state = baseState({
      currentPlayer: 0,
      currentHighBid: 19,
      highBidder: null,
      hasPassed: [false, false, false, false],
      hands: [
        [
          card("A", "clubs"),
          card("A", "diamonds"),
          card("10", "hearts"),
          card("10", "spades"),
          card("9", "clubs"),
        ],
        [],
        [],
        [],
      ],
    });
    const move = pinochleBotMove(state) as { type: string; amount: number };
    expect(move.type).toBe("bid");
    expect(move.amount).toBe(20);
  });

  it("passes when no strong hand and highBidder is set", () => {
    const state = baseState({
      currentPlayer: 0,
      currentHighBid: 22,
      highBidder: 1,
      hasPassed: [false, false, false, false],
      hands: [
        [card("9", "clubs"), card("J", "diamonds"), card("Q", "hearts"), card("K", "spades")],
        [],
        [],
        [],
      ],
    });
    const move = pinochleBotMove(state) as { type: string };
    expect(move.type).toBe("pass");
  });

  it("passes when high cards < 4 and highBidder is null", () => {
    const state = baseState({
      currentPlayer: 0,
      currentHighBid: 19,
      highBidder: null,
      hasPassed: [false, false, false, false],
      hands: [
        [
          card("A", "clubs"),
          card("9", "diamonds"),
          card("9", "hearts"),
          card("J", "spades"),
          card("Q", "clubs"),
        ],
        [],
        [],
        [],
      ],
    });
    const move = pinochleBotMove(state) as { type: string };
    expect(move.type).toBe("pass");
  });
});

// ── declareTrump phase ────────────────────────────────────────────────────────

describe("pinochle bot — declareTrump phase", () => {
  it("picks the suit with the most meld", () => {
    // Hand heavily weighted to clubs: A♣A♣10♣10♣K♣K♣ — very high meld in clubs
    const state = baseState({
      phase: "declareTrump",
      currentPlayer: 0,
      hands: [
        [
          card("A", "clubs"),
          card("A", "clubs"),
          card("10", "clubs"),
          card("10", "clubs"),
          card("K", "clubs"),
          card("K", "clubs"),
          card("Q", "clubs"),
          card("Q", "clubs"),
          card("J", "clubs"),
          card("J", "clubs"),
          card("9", "clubs"),
          card("9", "clubs"),
        ],
        [],
        [],
        [],
      ],
    });
    const move = pinochleBotMove(state) as { type: string; suit: string };
    expect(move.type).toBe("declareTrump");
    expect(move.suit).toBe("clubs");
  });

  it("returns a valid standard suit", () => {
    const state = baseState({
      phase: "declareTrump",
      currentPlayer: 0,
      hands: [
        [card("A", "hearts"), card("A", "spades"), card("10", "diamonds"), card("10", "clubs")],
        [],
        [],
        [],
      ],
    });
    const move = pinochleBotMove(state) as { type: string; suit: string };
    expect(move.type).toBe("declareTrump");
    expect(["clubs", "diamonds", "hearts", "spades"]).toContain(move.suit);
  });
});

// ── Playing phase ─────────────────────────────────────────────────────────────

describe("pinochle bot — playing phase", () => {
  it("plays a valid card when trumpSuit is set", () => {
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      trumpSuit: "spades",
      ledSuit: null,
      currentTrick: [null, null, null, null],
      hands: [[card("A", "clubs"), card("K", "hearts"), card("Q", "diamonds")], [], [], []],
    });
    const move = pinochleBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(state.hands[0].length);
  });

  it("returns null when phase is playing but trumpSuit is null", () => {
    const state = baseState({
      phase: "playing",
      trumpSuit: null,
      hands: [[card("A", "clubs")], [], [], []],
    });
    expect(pinochleBotMove(state)).toBeNull();
  });
});

// ── Unknown phase ─────────────────────────────────────────────────────────────

describe("pinochle bot — unknown phase", () => {
  it("returns null for an unrecognized phase", () => {
    const state = baseState({ phase: "finished" as never });
    expect(pinochleBotMove(state)).toBeNull();
  });
});
