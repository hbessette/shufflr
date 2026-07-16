import { describe, expect, it } from "vitest";
import { botMoveGenerators } from "../../src/games/botMoves.ts";
import { euchreLogic } from "../../src/games/euchre.ts";
import type { EuchreState, PlayingCard } from "@shufflr/shared";

const euchreBotMove = botMoveGenerators.euchre;

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

function makeBidding1State(overrides: Partial<EuchreState> = {}): EuchreState {
  return {
    phase: "bidding1",
    hands: [
      [C("9", "clubs"), C("10", "clubs"), C("J", "clubs"), C("Q", "clubs"), C("K", "clubs")],
      [C("9", "hearts"), C("10", "hearts"), C("J", "hearts"), C("Q", "hearts"), C("K", "hearts")],
      [
        C("9", "diamonds"),
        C("10", "diamonds"),
        C("J", "diamonds"),
        C("Q", "diamonds"),
        C("K", "diamonds"),
      ],
      [C("9", "spades"), C("10", "spades"), C("J", "spades"), C("Q", "spades"), C("K", "spades")],
    ],
    scores: [0, 0],
    dealer: 0,
    currentPlayer: 1,
    upCard: C("A", "spades"),
    trumpSuit: null,
    callerTeam: null,
    trickLeader: 1,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0],
    passCount: 0,
    ...overrides,
  };
}

function makePlayingState(overrides: Partial<EuchreState> = {}): EuchreState {
  return {
    phase: "playing",
    hands: [
      [C("A", "spades"), C("K", "hearts")],
      [C("9", "spades"), C("10", "hearts")],
      [C("Q", "spades"), C("9", "hearts")],
      [C("J", "spades"), C("A", "hearts")],
    ],
    scores: [0, 0],
    dealer: 3,
    currentPlayer: 0,
    upCard: null,
    trumpSuit: "spades",
    callerTeam: 0,
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0],
    passCount: 0,
    ...overrides,
  };
}

// ── Bidding round 1 ───────────────────────────────────────────────────────────

describe("Euchre bot — bidding1", () => {
  it("orders up when holding 3+ cards of the up card suit", () => {
    const state = makeBidding1State({
      currentPlayer: 0,
      hands: [
        [C("9", "spades"), C("10", "spades"), C("J", "spades"), C("Q", "clubs"), C("K", "clubs")],
        ...makeBidding1State().hands.slice(1),
      ],
      upCard: C("A", "spades"),
    });
    const move = euchreBotMove(state) as { type: string };
    expect(move.type).toBe("orderUp");
  });

  it("passes when holding fewer than 3 cards of the up card suit", () => {
    const state = makeBidding1State({
      currentPlayer: 1,
      upCard: C("A", "spades"),
    });
    const move = euchreBotMove(state) as { type: string };
    expect(move.type).toBe("pass");
  });

  it("produces a valid move accepted by the game logic", () => {
    const state = makeBidding1State({ currentPlayer: 1 });
    const move = euchreBotMove(state);
    const next = euchreLogic.update(state, move, 1);
    expect(next).not.toBeNull();
  });
});

// ── Discarding ────────────────────────────────────────────────────────────────

describe("Euchre bot — discarding", () => {
  it("discards a card within hand bounds", () => {
    const state = makeBidding1State({
      phase: "discarding",
      currentPlayer: 0,
      trumpSuit: "spades",
      callerTeam: 1,
      hands: [
        [
          C("9", "clubs"),
          C("10", "clubs"),
          C("J", "clubs"),
          C("Q", "clubs"),
          C("K", "clubs"),
          C("A", "spades"),
        ],
        ...makeBidding1State().hands.slice(1),
      ],
    });
    const move = euchreBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("discard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(6);
  });

  it("produces a valid move accepted by the game logic", () => {
    const state = makeBidding1State({
      phase: "discarding",
      currentPlayer: 0,
      trumpSuit: "spades",
      callerTeam: 1,
      hands: [
        [
          C("9", "clubs"),
          C("10", "clubs"),
          C("J", "clubs"),
          C("Q", "clubs"),
          C("K", "clubs"),
          C("A", "spades"),
        ],
        ...makeBidding1State().hands.slice(1),
      ],
    });
    const move = euchreBotMove(state);
    const next = euchreLogic.update(state, move, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
  });
});

// ── Bidding round 2 ───────────────────────────────────────────────────────────

describe("Euchre bot — bidding2", () => {
  it("calls a suit when holding 3+ of a valid suit", () => {
    const state = makeBidding1State({
      phase: "bidding2",
      currentPlayer: 2,
      upCard: C("A", "spades"),
      hands: [
        ...makeBidding1State().hands.slice(0, 2),
        [
          C("9", "clubs"),
          C("10", "clubs"),
          C("J", "clubs"),
          C("Q", "diamonds"),
          C("K", "diamonds"),
        ],
        makeBidding1State().hands[3],
      ],
    });
    const move = euchreBotMove(state) as { type: string; suit?: string };
    expect(move.type).toBe("callSuit");
    expect(move.suit).toBe("clubs");
  });

  it("never calls the turned-down suit", () => {
    for (let i = 0; i < 20; i++) {
      const state = makeBidding1State({
        phase: "bidding2",
        currentPlayer: 0,
        upCard: C("A", "spades"),
      });
      const move = euchreBotMove(state) as { type: string; suit?: string };
      if (move.type === "callSuit") {
        expect(move.suit).not.toBe("spades");
      }
    }
  });

  it("dealer always calls (stick the dealer) when they must", () => {
    const state = makeBidding1State({
      phase: "bidding2",
      currentPlayer: 0,
      dealer: 0,
      upCard: C("A", "spades"),
      options: { noStickTheDealer: false },
    });
    const move = euchreBotMove(state) as { type: string };
    expect(move.type).toBe("callSuit");
  });

  it("produces a valid move accepted by the game logic", () => {
    const state = makeBidding1State({
      phase: "bidding2",
      currentPlayer: 0,
      dealer: 0,
      upCard: C("A", "spades"),
    });
    const move = euchreBotMove(state);
    const next = euchreLogic.update(state, move, 0);
    expect(next).not.toBeNull();
  });
});

// ── Playing ───────────────────────────────────────────────────────────────────

describe("Euchre bot — playing", () => {
  it("plays a card within hand bounds", () => {
    const state = makePlayingState({ currentPlayer: 0 });
    const move = euchreBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(state.hands[0].length);
  });

  it("follows suit when able", () => {
    const state = makePlayingState({
      currentPlayer: 1,
      ledSuit: "spades",
      trickLeader: 0,
      currentTrick: [C("A", "spades"), null, null, null],
    });
    const move = euchreBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    const card = state.hands[1][move.handIndex];
    expect(card.suit).toBe("spades");
  });

  it("can play any card when unable to follow suit", () => {
    const state = makePlayingState({
      currentPlayer: 1,
      ledSuit: "diamonds",
      trickLeader: 0,
      currentTrick: [C("A", "diamonds"), null, null, null],
      hands: [
        [C("A", "diamonds")],
        [C("9", "hearts"), C("10", "clubs")],
        [C("Q", "spades")],
        [C("J", "spades")],
      ],
    });
    const move = euchreBotMove(state) as { type: string; handIndex: number };
    expect(move.type).toBe("playCard");
    expect(move.handIndex).toBeGreaterThanOrEqual(0);
    expect(move.handIndex).toBeLessThan(2);
  });

  it("produces a valid move accepted by the game logic", () => {
    const state = makePlayingState({ currentPlayer: 0 });
    const move = euchreBotMove(state);
    const next = euchreLogic.update(state, move, 0);
    expect(next).not.toBeNull();
  });
});

// ── Full game simulation ──────────────────────────────────────────────────────

describe("Euchre bot — full game simulation", () => {
  it("can play a complete game with 4 bots without crashing", () => {
    let state = euchreLogic.start(4);
    let moves = 0;
    const maxMoves = 2000;

    while (!euchreLogic.isDone(state) && moves < maxMoves) {
      const move = euchreBotMove(state);
      const next = euchreLogic.update(state, move, state.currentPlayer);
      expect(next).not.toBeNull();
      state = next!;
      moves++;
    }

    expect(euchreLogic.isDone(state)).toBe(true);
    expect(state.phase).toBe("finished");
    expect(Math.max(state.scores[0], state.scores[1])).toBeGreaterThanOrEqual(10);
  });

  it("finishes within a reasonable number of moves", () => {
    let state = euchreLogic.start(4);
    let moves = 0;
    const maxMoves = 2000;

    while (!euchreLogic.isDone(state) && moves < maxMoves) {
      const move = euchreBotMove(state);
      const next = euchreLogic.update(state, move, state.currentPlayer);
      if (!next) break;
      state = next;
      moves++;
    }

    expect(moves).toBeLessThan(maxMoves);
  });
});
