import { describe, expect, it } from "vitest";
import { botMoveGenerators } from "../../src/games/botMoves.ts";
import { ginRummyLogic } from "../../src/games/ginRummy.ts";
import type { GinRummyState, PlayingCard } from "@shufflr/shared";

const ginRummyBotMove = botMoveGenerators.ginRummy;

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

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

function makeDiscardState(overrides: Partial<GinRummyState> = {}): GinRummyState {
  return {
    phase: "discard",
    hands: [
      [C("A"), C("2"), C("3"), C("4"), C("5"), C("6"), C("7"), C("8"), C("9"), C("10"), C("J")],
      [
        C("K"),
        C("Q"),
        C("A", "hearts"),
        C("2", "hearts"),
        C("3", "hearts"),
        C("4", "hearts"),
        C("5", "hearts"),
        C("6", "hearts"),
        C("7", "hearts"),
        C("8", "hearts"),
      ],
    ],
    drawPile: [C("9", "hearts")],
    discardPile: [C("10", "hearts")],
    currentPlayer: 0,
    scores: [0, 0],
    dealer: 0,
    drewFromDiscard: false,
    lastRoundResult: null,
    ...overrides,
  };
}

// ── Draw phase ────────────────────────────────────────────────────────────────

describe("Gin Rummy bot — draw phase", () => {
  it("returns drawStock or drawDiscard", () => {
    const state = makeDrawState();
    const move = ginRummyBotMove(state) as { type: string };
    expect(["drawStock", "drawDiscard"]).toContain(move.type);
  });

  it("draws from discard when it improves deadwood", () => {
    const state = makeDrawState({
      currentPlayer: 0,
      hands: [
        [C("A"), C("2"), C("3"), C("4"), C("5"), C("6"), C("7"), C("8"), C("9"), C("K", "hearts")],
        makeDrawState().hands[1],
      ],
      discardPile: [C("10")],
    });
    const move = ginRummyBotMove(state) as { type: string };
    expect(move.type).toBe("drawDiscard");
  });

  it("produces a valid move accepted by the game logic", () => {
    const state = makeDrawState();
    const move = ginRummyBotMove(state);
    const next = ginRummyLogic.update(state, move, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("discard");
  });
});

// ── Discard phase ─────────────────────────────────────────────────────────────

describe("Gin Rummy bot — discard phase", () => {
  it("returns discard or knock with a valid handIndex", () => {
    const state = makeDiscardState();
    const move = ginRummyBotMove(state) as { type: string; handIndex: number };
    expect(["discard", "knock"]).toContain(move.type);
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(state.hands[0].length);
  });

  it("respects drewFromDiscard — does not discard the last card drawn", () => {
    for (let i = 0; i < 20; i++) {
      const state = makeDiscardState({ drewFromDiscard: true });
      const move = ginRummyBotMove(state) as { type: string; handIndex: number };
      expect(move.handIndex).not.toBe(state.hands[0].length - 1);
    }
  });

  it("knocks when deadwood is low enough", () => {
    const state = makeDiscardState({
      hands: [
        [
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
          C("K", "hearts"),
        ],
        makeDiscardState().hands[1],
      ],
    });
    const move = ginRummyBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("knock");
  });

  it("produces a valid move accepted by the game logic", () => {
    const state = makeDiscardState();
    const move = ginRummyBotMove(state);
    const next = ginRummyLogic.update(state, move, 0);
    expect(next).not.toBeNull();
  });
});

// ── Full game simulation ──────────────────────────────────────────────────────

describe("Gin Rummy bot — full game simulation", () => {
  it("can play a complete game with 2 bots without crashing", () => {
    let state = ginRummyLogic.start(2);
    let moves = 0;
    const maxMoves = 5000;

    while (!ginRummyLogic.isDone(state) && moves < maxMoves) {
      const move = ginRummyBotMove(state);
      const next = ginRummyLogic.update(state, move, state.currentPlayer);
      expect(next).not.toBeNull();
      state = next!;
      moves++;
    }

    expect(ginRummyLogic.isDone(state)).toBe(true);
    expect(state.phase).toBe("finished");
    expect(Math.max(state.scores[0], state.scores[1])).toBeGreaterThanOrEqual(100);
  });

  it("finishes within a reasonable number of moves", () => {
    let state = ginRummyLogic.start(2);
    let moves = 0;
    const maxMoves = 5000;

    while (!ginRummyLogic.isDone(state) && moves < maxMoves) {
      const move = ginRummyBotMove(state);
      const next = ginRummyLogic.update(state, move, state.currentPlayer);
      if (!next) break;
      state = next;
      moves++;
    }

    expect(moves).toBeLessThan(maxMoves);
  });

  it("multiple games all complete successfully", () => {
    for (let g = 0; g < 5; g++) {
      let state = ginRummyLogic.start(2);
      let moves = 0;
      const maxMoves = 5000;

      while (!ginRummyLogic.isDone(state) && moves < maxMoves) {
        const move = ginRummyBotMove(state);
        const next = ginRummyLogic.update(state, move, state.currentPlayer);
        if (!next) break;
        state = next;
        moves++;
      }

      expect(ginRummyLogic.isDone(state)).toBe(true);
    }
  });
});
