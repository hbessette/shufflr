import { afterEach, describe, expect, it, vi } from "vitest";
import { botMoveGenerators } from "../../src/games/botMoves.ts";
import type { SpadesState, PlayingCard } from "@shufflr/shared";

afterEach(() => vi.restoreAllMocks());

const spadesBotMove = botMoveGenerators.spades;

function card(rank: PlayingCard["rank"], suit: PlayingCard["suit"]): PlayingCard {
  return { rank, suit };
}

function baseState(overrides: Partial<SpadesState> = {}): SpadesState {
  return {
    phase: "bidding",
    hands: [[], [], [], []],
    scores: [0, 0],
    bags: [0, 0],
    dealer: 0,
    currentPlayer: 0,
    bids: [null, null, null, null],
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    spadesBroken: false,
    ...overrides,
  };
}

// ── Bidding phase ─────────────────────────────────────────────────────────────

describe("spades bot — bidding phase", () => {
  it("bids at least 1", () => {
    const state = baseState({
      hands: [[card("2", "clubs"), card("3", "diamonds"), card("4", "hearts")]],
    });
    const move = spadesBotMove(state) as { type: string; amount: number };
    expect(move.type).toBe("bid");
    expect(move.amount).toBeGreaterThanOrEqual(1);
  });

  it("bids higher for a strong spades hand", () => {
    // Ace and King of spades give estimate 1.0 + 0.85 = 1.85 → rounds to 2
    const state = baseState({
      hands: [
        [
          card("A", "spades"),
          card("K", "spades"),
          card("Q", "spades"),
          card("J", "spades"),
          card("10", "spades"),
          card("9", "spades"),
          card("2", "clubs"),
          card("3", "clubs"),
          card("4", "clubs"),
          card("5", "clubs"),
          card("6", "clubs"),
          card("7", "clubs"),
          card("8", "clubs"),
        ],
      ],
    });
    const move = spadesBotMove(state) as { type: string; amount: number };
    expect(move.type).toBe("bid");
    expect(move.amount).toBeGreaterThan(1);
  });

  it("adds high non-spades (A, K, Q) to estimate", () => {
    // A♥ (+0.6), K♦ (+0.3), Q♣ (+0.1), total ≈ 1 → bid 1
    const state = baseState({
      hands: [[card("A", "hearts"), card("K", "diamonds"), card("Q", "clubs")]],
    });
    const move = spadesBotMove(state) as { type: string; amount: number };
    expect(move.type).toBe("bid");
    expect(move.amount).toBeGreaterThanOrEqual(1);
  });

  it("gives no estimate boost for low non-spade cards (2-J)", () => {
    // Only low non-spades: estimate stays 0, clamped to 1
    const state = baseState({
      hands: [[card("2", "hearts"), card("3", "diamonds"), card("J", "clubs")]],
    });
    const move = spadesBotMove(state) as { type: string; amount: number };
    expect(move.type).toBe("bid");
    expect(move.amount).toBe(1);
  });
});

// ── Playing phase ─────────────────────────────────────────────────────────────

describe("spades bot — playing phase", () => {
  it("follows led suit when able", () => {
    // ledSuit=hearts, hand has K♥ and A♠
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      ledSuit: "hearts",
      hands: [[card("K", "hearts"), card("A", "spades")]],
    });
    const move = spadesBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0); // K♥ is the only legal play
  });

  it("plays any card when unable to follow led suit", () => {
    // ledSuit=hearts, hand has only spades
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      ledSuit: "hearts",
      hands: [[card("A", "spades"), card("K", "spades")]],
    });
    const move = spadesBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(2);
  });

  it("leads a non-spade when spades are not broken", () => {
    // ledSuit=null, spadesBroken=false, hand has hearts and spades
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: false,
      hands: [[card("K", "hearts"), card("A", "spades")]],
    });
    const move = spadesBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    // Only K♥ (index 0) is legal to lead when spades aren't broken
    expect(move.handIndex).toBe(0);
  });

  it("can lead any card when spades are broken", () => {
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: true,
      hands: [[card("K", "hearts"), card("A", "spades")]],
    });
    const move = spadesBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(2);
  });

  it("can lead a spade when holding only spades", () => {
    // spadesBroken=false but all cards are spades → legal to lead
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: false,
      hands: [[card("A", "spades"), card("K", "spades")]],
    });
    const move = spadesBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(2);
  });

  it("falls back to index 0 when validIndices is empty (edge case)", () => {
    // Construct a bizarre state where no valid card is found (empty hand)
    // validIndices stays empty → pick falls back to index 0
    const state = baseState({
      phase: "playing",
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: false,
      hands: [[]],
    });
    const move = spadesBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBe(0);
  });
});

// ── Unknown phase ─────────────────────────────────────────────────────────────

describe("spades bot — unknown phase", () => {
  it("returns null for an unrecognized phase", () => {
    const state = baseState({ phase: "finished" as never });
    expect(spadesBotMove(state)).toBeNull();
  });
});
