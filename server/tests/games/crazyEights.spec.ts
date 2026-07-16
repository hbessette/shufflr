import { describe, expect, it } from "vitest";
import { crazyEightsLogic } from "../../src/games/crazyEights.ts";
import type { CrazyEightsState } from "@shufflr/shared";

/**
 * Helper to build a 2-player state
 * Player 0's hand always contains a playable card (clubs A) and an
 * unplayable card (hearts K).  The active suit is "clubs".
 */
function makeState(overrides: Partial<CrazyEightsState> = {}): CrazyEightsState {
  return {
    hands: [
      [
        { suit: "clubs", rank: "A" }, // playable (matches activeSuit)
        { suit: "hearts", rank: "K" }, // not playable
      ],
      [
        { suit: "diamonds", rank: "2" },
        { suit: "spades", rank: "J" },
      ],
    ],
    drawPile: [
      { suit: "diamonds", rank: "7" }, // not playable
      { suit: "spades", rank: "4" }, // not playable
    ],
    discardPile: [{ suit: "clubs", rank: "5" }],
    currentPlayer: 0,
    activeSuit: "clubs",
    winner: null,
    ...overrides,
  };
}

describe(`Crazy Eight's start() logic`, () => {
  it("should deal 7 cards to each player in a 2 player game", () => {
    expect(crazyEightsLogic.start(2).hands[0].length).toStrictEqual(7);
  });
  it("should deal 5 cards to each player in a 3+ player game", () => {
    expect(crazyEightsLogic.start(5).hands[0].length).toStrictEqual(5);
  });
  it("should not have an eight as the top card of the draw pile", () => {
    expect(crazyEightsLogic.start(5).drawPile[0].rank).not.toStrictEqual(8);
  });
  it("should never place an 8 as the starting discard top, even when the initial flip is an 8", () => {
    // After dealing a 2-player game ~38 cards remain; 4 are 8s (~10.5% chance per flip).
    // 200 runs makes it astronomically unlikely the skip-8s branch is never hit.
    for (let i = 0; i < 200; i++) {
      const state = crazyEightsLogic.start(2);
      expect(state.discardPile[state.discardPile.length - 1].rank).not.toBe("8");
    }
  });
});

describe(`Crazy Eight's update() logic`, () => {
  it("should move the played card to the top of the discard pile", () => {
    const state = makeState();
    // Player 0 plays clubs A (index 0) — matches activeSuit "clubs"
    const newState = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.discardPile[newState!.discardPile.length - 1]).toStrictEqual({
      suit: "clubs",
      rank: "A",
    });
  });

  it("should return null for an out-of-turn move", () => {
    // currentPlayer is 0; player 1 tries to move
    const state = makeState({ currentPlayer: 0 });
    expect(crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 1)).toBeNull();
  });

  it("should return null for an ill-formed move", () => {
    const state = makeState();
    expect(crazyEightsLogic.update(state, null, 0)).toBeNull();
    expect(crazyEightsLogic.update(state, { type: "invalid" }, 0)).toBeNull();
    expect(crazyEightsLogic.update(state, { type: "playCard" }, 0)).toBeNull(); // missing handIndex
  });

  it("should return null for a move on an already-won game", () => {
    const state = makeState({ winner: 0 });
    expect(crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
    expect(crazyEightsLogic.update(state, { type: "draw" }, 0)).toBeNull();
  });

  it("should draw exactly one card when the hand already has a playable card, then advance turn", () => {
    const state = makeState();
    const newState = crazyEightsLogic.update(state, { type: "draw" }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.hands[0]).toHaveLength(3);
    expect(newState!.currentPlayer).toBe(1);
  });

  it("should draw exactly one card and advance turn (top of pile drawn first)", () => {
    const state = makeState({
      hands: [
        [{ suit: "spades", rank: "2" }], // no playable cards (not clubs, not rank 5, not 8)
        [{ suit: "diamonds", rank: "3" }],
      ],
      drawPile: [
        { suit: "spades", rank: "3" },
        { suit: "clubs", rank: "3" }, // drawn first (end of pile)
      ],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });

    const newState = crazyEightsLogic.update(state, { type: "draw" }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.hands[0]).toHaveLength(2);
    expect(newState!.hands[0].some((c) => c.suit === "clubs" && c.rank === "3")).toBe(true);
    expect(newState!.currentPlayer).toBe(1);
  });

  it("should advance turn after a draw even when the pile is exhausted", () => {
    const stateWithDraw = makeState({
      hands: [
        [{ suit: "spades", rank: "2" }], // no playable cards initially
        [{ suit: "diamonds", rank: "3" }],
      ],
      drawPile: [{ suit: "clubs", rank: "3" }], // playable
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const afterDraw = crazyEightsLogic.update(stateWithDraw, { type: "draw" }, 0);
    expect(afterDraw).not.toBeNull();
    expect(afterDraw!.currentPlayer).toBe(1);

    const stateExhausted = makeState({
      hands: [[{ suit: "spades", rank: "2" }], [{ suit: "diamonds", rank: "3" }]],
      drawPile: [],
      discardPile: [{ suit: "clubs", rank: "5" }], // only 1 card; can't reshuffle
      activeSuit: "clubs",
    });
    const afterExhausted = crazyEightsLogic.update(stateExhausted, { type: "draw" }, 0);
    expect(afterExhausted).not.toBeNull();
    expect(afterExhausted!.currentPlayer).toBe(1);
    expect(afterExhausted!.hands[0]).toHaveLength(1);
  });

  it("should reshuffle the discard pile into the draw pile when the draw pile runs out", () => {
    // drawPile is empty; discardPile has two cards — the top card stays, the rest become the new draw pile
    const state = makeState({
      hands: [
        [{ suit: "spades", rank: "2" }], // no playable cards (not clubs, not rank 5, not 8)
        [{ suit: "diamonds", rank: "3" }],
      ],
      drawPile: [],
      discardPile: [
        { suit: "clubs", rank: "3" }, // will be reshuffled into draw pile (playable: clubs = activeSuit)
        { suit: "clubs", rank: "5" }, // top card — stays in discard
      ],
      activeSuit: "clubs",
    });

    const newState = crazyEightsLogic.update(state, { type: "draw" }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.currentPlayer).toBe(1);
    expect(newState!.hands[0].some((c) => c.suit === "clubs" && c.rank === "3")).toBe(true);
    // Only the original top card remains in the discard pile
    expect(newState!.discardPile).toStrictEqual([{ suit: "clubs", rank: "5" }]);
  });

  it("should update the state to have the next person playing once we play", () => {
    const state = makeState({ currentPlayer: 0 });
    // Player 0 plays clubs A (index 0)
    const newState = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.currentPlayer).toBe(1);
  });
});

describe(`Crazy Eight's isDone() logic`, () => {
  it("should mark done if there is a winner", () => {
    expect(crazyEightsLogic.isDone(makeState({ winner: 0 }))).toBe(true);
  });
  it("should mark not done if there is not a winner yet", () => {
    expect(crazyEightsLogic.isDone(makeState({ winner: null }))).toBe(false);
  });
});

describe(`Crazy Eight's viewAs() logic`, () => {
  it("should display a valid view for all fields", () => {
    const state = makeState();
    const view = crazyEightsLogic.viewAs(state, 0);

    expect(view.myHand).toStrictEqual(state.hands[0]);
    expect(view.handCounts).toStrictEqual([2, 2]);
    expect(view.discardTop).toStrictEqual({ suit: "clubs", rank: "5" });
    expect(view.drawPileCount).toBe(2);
    expect(view.currentPlayer).toBe(0);
    expect(view.activeSuit).toBe("clubs");
    expect(view.winner).toBeNull();
    expect(view.myIndex).toBe(0);

    // Watcher sees no hand and myIndex -1
    const watcherView = crazyEightsLogic.viewAs(state, -1);
    expect(watcherView.myHand).toStrictEqual([]);
    expect(watcherView.myIndex).toBe(-1);
  });
});

describe(`Crazy Eight's tagView() logic`, () => {
  it("should tag the view as crazyEights", () => {
    const view = crazyEightsLogic.viewAs(makeState(), 0);
    expect(crazyEightsLogic.tagView(view).type).toBe("crazyEights");
  });
});

describe("Crazy Eights update() — uncovered branches", () => {
  it("returns null when playing a card that doesn't match suit or rank", () => {
    const state = makeState({
      hands: [[{ suit: "hearts", rank: "K" }], [{ suit: "diamonds", rank: "2" }]],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const result = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(result).toBeNull();
  });

  it("returns null when playing an 8 without declaring a suit", () => {
    const state = makeState({
      hands: [[{ suit: "hearts", rank: "8" }], [{ suit: "diamonds", rank: "2" }]],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const result = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(result).toBeNull();
  });

  it("sets activeSuit from declaredSuit when an 8 is played", () => {
    const state = makeState({
      hands: [
        [
          { suit: "hearts", rank: "8" },
          { suit: "spades", rank: "3" },
        ],
        [{ suit: "diamonds", rank: "2" }],
      ],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const result = crazyEightsLogic.update(
      state,
      { type: "playCard", handIndex: 0, declaredSuit: "diamonds" },
      0,
    );
    expect(result).not.toBeNull();
    expect(result!.activeSuit).toBe("diamonds");
  });

  it("sets winner when a player plays their last card", () => {
    const state = makeState({
      hands: [[{ suit: "clubs", rank: "3" }], [{ suit: "diamonds", rank: "2" }]],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const result = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(result).not.toBeNull();
    expect(result!.winner).toBe(0);
  });

  it("allows playing a card that matches rank but not suit", () => {
    const state = makeState({
      hands: [[{ suit: "hearts", rank: "5" }], [{ suit: "diamonds", rank: "2" }]],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const result = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(result).not.toBeNull();
  });

  it("returns null for an out-of-range handIndex", () => {
    const state = makeState();
    const result = crazyEightsLogic.update(state, { type: "playCard", handIndex: 99 }, 0);
    expect(result).toBeNull();
  });
});

describe(`Crazy Eight's describeMove() logic`, () => {
  it("should describe an unknown move", () => {
    const state = makeState();
    expect(crazyEightsLogic.describeMove(state, state, null, 0)).toBe(" made an unknown move");
  });

  it("should describe a draw", () => {
    const state = makeState();
    expect(crazyEightsLogic.describeMove(state, state, { type: "draw" }, 0)).toBe(" drew a card");
  });

  it("should describe a standard paly", () => {
    const state = makeState();
    // Player 0, index 0 → clubs A
    expect(crazyEightsLogic.describeMove(state, state, { type: "playCard", handIndex: 0 }, 0)).toBe(
      " played A of clubs",
    );
  });

  it("should describe playing an 8 and the new suit", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "8" }, // index 0
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "2" }],
      ],
    });
    expect(
      crazyEightsLogic.describeMove(
        state,
        state,
        { type: "playCard", handIndex: 0, declaredSuit: "hearts" },
        0,
      ),
    ).toBe(" played 8 of clubs and declared hearts");
  });

  it("returns generic text when card is missing from hand", () => {
    const state = makeState();
    expect(
      crazyEightsLogic.describeMove(state, state, { type: "playCard", handIndex: 99 }, 0),
    ).toBe(" played a card");
  });

  it("should say the player won the game on a winning play", () => {
    const state = makeState({
      hands: [[{ suit: "clubs", rank: "3" }], [{ suit: "diamonds", rank: "2" }]],
    });
    const next = crazyEightsLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(next!.winner).toBe(0);
    expect(crazyEightsLogic.describeMove(state, next!, { type: "playCard", handIndex: 0 }, 0)).toBe(
      " played 3 of clubs and won the game.",
    );
  });
});
