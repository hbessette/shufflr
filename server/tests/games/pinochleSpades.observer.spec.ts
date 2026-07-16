import { describe, expect, it } from "vitest";
import { gameObservers } from "../../src/games/gameObserver.ts";

const FOUR = ["p0", "p1", "p2", "p3"];

// ─── Pinochle observer ────────────────────────────────────────────────────────

describe("Pinochle observer determineOutcomes()", () => {
  const baseState = {
    phase: "finished" as const,
    hands: [[], [], [], []],
    scores: [0, 0] as [number, number],
    dealer: 0,
    currentPlayer: 0,
    currentHighBid: 20,
    highBidder: 0,
    hasPassed: [false, true, true, true],
    trumpSuit: "clubs" as const,
    meldByPlayer: [0, 0, 0, 0],
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    countersWon: [0, 0] as [number, number],
    lastTrickWinner: null,
  };

  it("team 0 (players 0 and 2) wins when scores[0] > scores[1]", () => {
    const state = { ...baseState, scores: [300, 100] as [number, number] };
    expect(gameObservers.pinochle.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "loss",
    ]);
  });

  it("team 1 (players 1 and 3) wins when scores[1] > scores[0]", () => {
    const state = { ...baseState, scores: [50, 250] as [number, number] };
    expect(gameObservers.pinochle.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "loss",
      "win",
      "loss",
      "win",
    ]);
  });

  it("team 0 wins on a tie (scores[0] >= scores[1])", () => {
    const state = { ...baseState, scores: [200, 200] as [number, number] };
    expect(gameObservers.pinochle.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "loss",
    ]);
  });

  it("team assignment is index-based: even = team 0, odd = team 1", () => {
    const state = { ...baseState, scores: [400, 100] as [number, number] };
    const result = gameObservers.pinochle.determineOutcomes(state, FOUR, -1);
    expect(result[0]).toBe("win"); // p0 — team 0
    expect(result[1]).toBe("loss"); // p1 — team 1
    expect(result[2]).toBe("win"); // p2 — team 0
    expect(result[3]).toBe("loss"); // p3 — team 1
  });
});

// ─── Spades observer ──────────────────────────────────────────────────────────

describe("Spades observer determineOutcomes()", () => {
  const baseState = {
    phase: "finished" as const,
    hands: [[], [], [], []],
    scores: [0, 0] as [number, number],
    bags: [0, 0] as [number, number],
    dealer: 0,
    currentPlayer: 0,
    bids: [3, 3, 3, 3],
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    spadesBroken: false,
  };

  it("team 0 (players 0 and 2) wins when scores[0] > scores[1]", () => {
    const state = { ...baseState, scores: [200, 100] as [number, number] };
    expect(gameObservers.spades.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "loss",
    ]);
  });

  it("team 1 (players 1 and 3) wins when scores[1] > scores[0]", () => {
    const state = { ...baseState, scores: [80, 210] as [number, number] };
    expect(gameObservers.spades.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "loss",
      "win",
      "loss",
      "win",
    ]);
  });

  it("team 0 wins on a tie (scores[0] >= scores[1])", () => {
    const state = { ...baseState, scores: [200, 200] as [number, number] };
    expect(gameObservers.spades.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "loss",
    ]);
  });

  it("team assignment is index-based: even = team 0, odd = team 1", () => {
    const state = { ...baseState, scores: [500, 50] as [number, number] };
    const result = gameObservers.spades.determineOutcomes(state, FOUR, -1);
    expect(result[0]).toBe("win"); // p0 — team 0
    expect(result[1]).toBe("loss"); // p1 — team 1
    expect(result[2]).toBe("win"); // p2 — team 0
    expect(result[3]).toBe("loss"); // p3 — team 1
  });
});
