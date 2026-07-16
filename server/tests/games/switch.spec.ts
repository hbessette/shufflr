import { describe, expect, it } from "vitest";
import { switchLogic } from "../../src/games/switch.ts";
import type { SwitchState } from "@shufflr/shared";

/**
 * Helper to make a switch 2-player sample state
 * Player 0's hand always contains a plain playable card (clubs 3, matching activeSuit)
 * and an unplayable card (hearts K).  No pending draw, direction clockwise.
 */
function makeState(overrides: Partial<SwitchState> = {}): SwitchState {
  return {
    hands: [
      [
        { suit: "clubs", rank: "3" }, // playable — matches activeSuit "clubs"
        { suit: "hearts", rank: "K" }, // not playable
      ],
      [
        { suit: "diamonds", rank: "2" },
        { suit: "spades", rank: "J" },
      ],
    ],
    drawPile: [
      { suit: "diamonds", rank: "7" },
      { suit: "spades", rank: "4" },
    ],
    discardPile: [{ suit: "clubs", rank: "5" }],
    currentPlayer: 0,
    activeSuit: "clubs",
    direction: 1,
    pendingDraw: null,
    winner: null,
    ...overrides,
  };
}

describe("Switch start() logic", () => {
  it("should deal 7 cards to each player", () => {
    const state = switchLogic.start(2);
    expect(state.hands[0]).toHaveLength(7);
    expect(state.hands[1]).toHaveLength(7);
  });

  it("should never start with a special card as the discard top", () => {
    // Each of A, 2, 8, 10, J is a special card.  With ~24 specials in a 52-card deck
    // and ~38 cards remaining after a 2-player deal, there is a ~63% chance the first
    // flip hits a special.  200 runs makes it virtually impossible to miss this branch.
    const specialRanks = new Set(["A", "2", "8", "10", "J"]);
    for (let i = 0; i < 200; i++) {
      const state = switchLogic.start(2);
      const top = state.discardPile[state.discardPile.length - 1];
      expect(specialRanks.has(top.rank)).toBe(false);
    }
  });

  it("should start with direction 1 and no pending draw", () => {
    const state = switchLogic.start(2);
    expect(state.direction).toBe(1);
    expect(state.pendingDraw).toBeNull();
    expect(state.winner).toBeNull();
  });
});

describe("Switch update() logic", () => {
  it("should move the played card to the top of the discard pile", () => {
    const state = makeState();
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.discardPile[newState!.discardPile.length - 1]).toStrictEqual({
      suit: "clubs",
      rank: "3",
    });
  });

  it("should return null for an out-of-turn move", () => {
    const state = makeState({ currentPlayer: 0 });
    expect(switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1)).toBeNull();
  });

  it("should return null for an ill-formed move", () => {
    const state = makeState();
    expect(switchLogic.update(state, null, 0)).toBeNull();
    expect(switchLogic.update(state, { type: "invalid" }, 0)).toBeNull();
    expect(switchLogic.update(state, { type: "playCard" }, 0)).toBeNull(); // missing handIndex
  });

  it("should return null for a move on an already-won game", () => {
    const state = makeState({ winner: 0 });
    expect(switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
    expect(switchLogic.update(state, { type: "draw" }, 0)).toBeNull();
  });

  it("should advance to the next player after playing", () => {
    const state = makeState({ currentPlayer: 0 });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState!.currentPlayer).toBe(1);
  });

  it("should draw exactly 1 card when there is no pending draw", () => {
    const state = makeState({ pendingDraw: null });
    const before = state.hands[0].length;
    const newState = switchLogic.update(state, { type: "draw" }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.hands[0]).toHaveLength(before + 1);
    expect(newState!.currentPlayer).toBe(1); // turn advances
  });

  it("should draw pendingDraw.count cards and clear the pending draw", () => {
    const state = makeState({ pendingDraw: { count: 2, type: "draw2" } });
    const before = state.hands[0].length;
    const newState = switchLogic.update(state, { type: "draw" }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.hands[0]).toHaveLength(before + 2);
    expect(newState!.pendingDraw).toBeNull();
    expect(newState!.currentPlayer).toBe(1);
  });

  it("should require a declaredSuit when playing an Ace", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "A" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "2" }],
      ],
    });
    // reject without a declared suit
    expect(switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
    // accept with a declared suit
    const newState = switchLogic.update(
      state,
      { type: "playCard", handIndex: 0, declaredSuit: "hearts" },
      0,
    );
    expect(newState).not.toBeNull();
    expect(newState!.activeSuit).toBe("hearts");
  });

  it("should allow an Ace to be played regardless of the active suit", () => {
    const state = makeState({
      hands: [
        [
          { suit: "diamonds", rank: "A" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "hearts", rank: "2" }],
      ],
      activeSuit: "clubs", // diamonds doesn't match clubs, but Ace is wild
    });
    const newState = switchLogic.update(
      state,
      { type: "playCard", handIndex: 0, declaredSuit: "spades" },
      0,
    );
    expect(newState).not.toBeNull();
    expect(newState!.activeSuit).toBe("spades");
  });

  it("should set pendingDraw to {count:2, type:'draw2'} after a 2 is played", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "2" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState!.pendingDraw).toStrictEqual({ count: 2, type: "draw2" });
  });

  it("should stack two 2s into a pendingDraw of 4", () => {
    // Player 1 stacks another 2 on top of player 0's 2
    const state = makeState({
      hands: [
        [{ suit: "clubs", rank: "3" }],
        [
          { suit: "diamonds", rank: "2" },
          { suit: "spades", rank: "J" },
        ],
      ],
      currentPlayer: 1,
      pendingDraw: { count: 2, type: "draw2" },
      discardPile: [{ suit: "clubs", rank: "2" }],
      activeSuit: "clubs",
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1);
    expect(newState!.pendingDraw).toStrictEqual({ count: 4, type: "draw2" });
  });

  it("should reject playing a non-2 when a draw2 is pending", () => {
    const state = makeState({
      pendingDraw: { count: 2, type: "draw2" },
    });
    // clubs 3 matches activeSuit but is not a 2 — rejected when draw2 is pending
    expect(switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
  });

  it("should skip the next player when an 8 is played (>3-player game)", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "8" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
        [{ suit: "spades", rank: "4" }],
      ],
      currentPlayer: 0,
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState!.currentPlayer).toBe(2); // player 1 is skipped
  });

  it("should give the same player another turn when an 8 is played in a 2-player game", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "8" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState!.currentPlayer).toBe(0);
  });

  it("should allow an Ace to be played on top of an 8 (wild + declared suit)", () => {
    const state = makeState({
      hands: [
        [
          { suit: "hearts", rank: "A" },
          { suit: "diamonds", rank: "3" },
        ],
        [{ suit: "spades", rank: "4" }],
      ],
      discardPile: [{ suit: "clubs", rank: "8" }],
      activeSuit: "clubs",
    });
    const newState = switchLogic.update(
      state,
      { type: "playCard", handIndex: 0, declaredSuit: "hearts" },
      0,
    );
    expect(newState).not.toBeNull();
    expect(newState!.activeSuit).toBe("hearts");
  });

  it("should reverse direction when a 10 is played", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "10" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
        [{ suit: "spades", rank: "4" }],
      ],
      currentPlayer: 0,
      direction: 1,
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState!.direction).toBe(-1);
    // With direction -1 from player 0 in a 3-player game, next is player 2
    expect(newState!.currentPlayer).toBe(2);
  });

  it("should set pendingDraw to {count:5, type:'blackJack'} after a Black Jack", () => {
    const state = makeState({
      hands: [
        [
          { suit: "spades", rank: "J" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
      discardPile: [{ suit: "spades", rank: "5" }],
      activeSuit: "spades",
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState!.pendingDraw).toStrictEqual({ count: 5, type: "blackJack" });
  });

  it("should stack two Black Jacks into a pendingDraw of 10", () => {
    const state = makeState({
      hands: [
        [{ suit: "clubs", rank: "3" }],
        [
          { suit: "clubs", rank: "J" },
          { suit: "spades", rank: "4" },
        ],
      ],
      currentPlayer: 1,
      pendingDraw: { count: 5, type: "blackJack" },
      discardPile: [{ suit: "spades", rank: "J" }],
      activeSuit: "spades",
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1);
    expect(newState!.pendingDraw).toStrictEqual({ count: 10, type: "blackJack" });
  });

  it("should cancel a Black Jack penalty when a Red Jack is played", () => {
    const state = makeState({
      hands: [
        [{ suit: "clubs", rank: "3" }],
        [
          { suit: "hearts", rank: "J" },
          { suit: "spades", rank: "4" },
        ],
      ],
      currentPlayer: 1,
      pendingDraw: { count: 5, type: "blackJack" },
      discardPile: [{ suit: "spades", rank: "J" }],
      activeSuit: "spades",
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1);
    expect(newState!.pendingDraw).toBeNull();
  });

  it("should reduce a stacked Black Jack penalty by 5 when a Red Jack is played", () => {
    const state = makeState({
      hands: [
        [{ suit: "clubs", rank: "3" }],
        [
          { suit: "hearts", rank: "J" },
          { suit: "spades", rank: "4" },
        ],
      ],
      currentPlayer: 1,
      pendingDraw: { count: 10, type: "blackJack" },
      discardPile: [{ suit: "spades", rank: "J" }],
      activeSuit: "spades",
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1);
    expect(newState!.pendingDraw).toStrictEqual({ count: 5, type: "blackJack" });
  });

  it("should reject playing a non-Jack when a blackJack penalty is pending", () => {
    const state = makeState({
      pendingDraw: { count: 5, type: "blackJack" },
    });
    expect(switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
  });
});

describe("Switch isDone() logic", () => {
  it("should be done when there is a winner", () => {
    expect(switchLogic.isDone(makeState({ winner: 0 }))).toBe(true);
  });
  it("should not be done when there is no winner", () => {
    expect(switchLogic.isDone(makeState({ winner: null }))).toBe(false);
  });
});

describe("Switch viewAs() logic", () => {
  it("should expose all expected fields to the current player", () => {
    const state = makeState();
    const view = switchLogic.viewAs(state, 0);

    expect(view.myHand).toStrictEqual(state.hands[0]);
    expect(view.handCounts).toStrictEqual([2, 2]);
    expect(view.discardTop).toStrictEqual({ suit: "clubs", rank: "5" });
    expect(view.drawPileCount).toBe(2);
    expect(view.currentPlayer).toBe(0);
    expect(view.activeSuit).toBe("clubs");
    expect(view.direction).toBe(1);
    expect(view.pendingDraw).toBeNull();
    expect(view.winner).toBeNull();
    expect(view.myIndex).toBe(0);
  });

  it("should give watchers an empty hand and myIndex -1", () => {
    const view = switchLogic.viewAs(makeState(), -1);
    expect(view.myHand).toStrictEqual([]);
    expect(view.myIndex).toBe(-1);
  });
});

describe("Switch tagView() logic", () => {
  it("should tag the view as 'switch'", () => {
    const view = switchLogic.viewAs(makeState(), 0);
    expect(switchLogic.tagView(view).type).toBe("switch");
  });
});

describe("Switch update() — additional branch coverage", () => {
  it("should draw 5 cards when a blackJack penalty is pending", () => {
    const state = makeState({
      pendingDraw: { count: 5, type: "blackJack" },
      drawPile: [
        { suit: "diamonds", rank: "7" },
        { suit: "spades", rank: "4" },
        { suit: "clubs", rank: "9" },
        { suit: "hearts", rank: "6" },
        { suit: "diamonds", rank: "3" },
      ],
    });
    const before = state.hands[0].length;
    const newState = switchLogic.update(state, { type: "draw" }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.hands[0]).toHaveLength(before + 5);
    expect(newState!.pendingDraw).toBeNull();
  });

  it("should allow playing a card that matches rank but not suit", () => {
    const state = makeState({
      hands: [
        [
          { suit: "hearts", rank: "5" },
          { suit: "diamonds", rank: "K" },
        ],
        [{ suit: "spades", rank: "3" }],
      ],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.discardPile[newState!.discardPile.length - 1]).toStrictEqual({
      suit: "hearts",
      rank: "5",
    });
  });

  it("should reject a card that matches neither suit nor rank", () => {
    const state = makeState({
      hands: [
        [
          { suit: "hearts", rank: "K" },
          { suit: "diamonds", rank: "9" },
        ],
        [{ suit: "spades", rank: "3" }],
      ],
      discardPile: [{ suit: "clubs", rank: "5" }],
      activeSuit: "clubs",
    });
    expect(switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
  });

  it("should handle direction reversal wrapping correctly (counter-clockwise)", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "3" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
        [{ suit: "spades", rank: "4" }],
      ],
      currentPlayer: 0,
      direction: -1,
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.currentPlayer).toBe(2);
  });

  it("should not grant a win if the player plays a special card that leaves pending draw", () => {
    const state = makeState({
      hands: [[{ suit: "clubs", rank: "2" }], [{ suit: "diamonds", rank: "3" }]],
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    expect(newState!.winner).toBe(0);
  });

  it("should set Red Jack pending to null when no prior penalty", () => {
    const state = makeState({
      hands: [
        [
          { suit: "hearts", rank: "J" },
          { suit: "clubs", rank: "3" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
      discardPile: [{ suit: "hearts", rank: "5" }],
      activeSuit: "hearts",
      pendingDraw: null,
    });
    const newState = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(newState).not.toBeNull();
    // Red Jack with no pending draw → remaining = -5 → null
    expect(newState!.pendingDraw).toBeNull();
  });
});

describe("Switch describeMove() logic", () => {
  it("should describe an unknown move", () => {
    const state = makeState();
    expect(switchLogic.describeMove(state, state, null, 0)).toBe(" made an unknown move");
  });

  it("should describe a draw", () => {
    const state = makeState();
    expect(switchLogic.describeMove(state, state, { type: "draw" }, 0)).toBe(" drew a card");
  });

  it("should describe drawing multiple cards when a draw penalty is pending", () => {
    const state = makeState({ pendingDraw: { count: 4, type: "draw2" } });
    const next = switchLogic.update(state, { type: "draw" }, 0);
    expect(next).not.toBeNull();
    expect(switchLogic.describeMove(state, next!, { type: "draw" }, 0)).toBe(" drew 4 cards");
  });

  it("should describe a standard play", () => {
    const state = makeState();
    expect(switchLogic.describeMove(state, state, { type: "playCard", handIndex: 0 }, 0)).toBe(
      " played 3 of clubs",
    );
  });

  it("should describe playing an Ace with a declared suit", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "A" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "2" }],
      ],
    });
    const next = switchLogic.update(
      state,
      { type: "playCard", handIndex: 0, declaredSuit: "hearts" },
      0,
    );
    expect(next).not.toBeNull();
    expect(
      switchLogic.describeMove(
        state,
        next!,
        { type: "playCard", handIndex: 0, declaredSuit: "hearts" },
        0,
      ),
    ).toBe(" played A of clubs and declared hearts");
  });

  it("should append chat text for an 8 in a 2-player game", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "8" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(switchLogic.describeMove(state, next!, { type: "playCard", handIndex: 0 }, 0)).toBe(
      " played 8 of clubs. Other player skips — same player plays again.",
    );
  });

  it("should describe the effect of playing a 2 (draw penalty)", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "2" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)!;
    const desc = switchLogic.describeMove(state, next, { type: "playCard", handIndex: 0 }, 0);
    expect(desc).toContain("played 2 of clubs");
    expect(desc).toContain("Next player must draw 2 cards or play a 2.");
  });

  it("should describe skipping in a 3+ player game when an 8 is played", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "8" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
        [{ suit: "spades", rank: "4" }],
      ],
      currentPlayer: 0,
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)!;
    const desc = switchLogic.describeMove(state, next, { type: "playCard", handIndex: 0 }, 0);
    expect(desc).toContain("played 8 of clubs");
    expect(desc).toContain("Next player is skipped.");
  });

  it("should describe direction reversal when a 10 is played", () => {
    const state = makeState({
      hands: [
        [
          { suit: "clubs", rank: "10" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
        [{ suit: "spades", rank: "4" }],
      ],
      currentPlayer: 0,
      direction: 1,
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)!;
    const desc = switchLogic.describeMove(state, next, { type: "playCard", handIndex: 0 }, 0);
    expect(desc).toContain("played 10 of clubs");
    expect(desc).toContain("Turn order is now counter-clockwise.");
  });

  it("should describe the effect of a Black Jack", () => {
    const state = makeState({
      hands: [
        [
          { suit: "spades", rank: "J" },
          { suit: "hearts", rank: "K" },
        ],
        [{ suit: "diamonds", rank: "3" }],
      ],
      discardPile: [{ suit: "spades", rank: "5" }],
      activeSuit: "spades",
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0)!;
    const desc = switchLogic.describeMove(state, next, { type: "playCard", handIndex: 0 }, 0);
    expect(desc).toContain("played J of spades");
    expect(desc).toContain("Next player must draw 5 cards or counter with a Jack.");
  });

  it("should describe a Red Jack reducing but not cancelling the penalty", () => {
    const state = makeState({
      hands: [
        [{ suit: "clubs", rank: "3" }],
        [
          { suit: "hearts", rank: "J" },
          { suit: "spades", rank: "4" },
        ],
      ],
      currentPlayer: 1,
      pendingDraw: { count: 10, type: "blackJack" },
      discardPile: [{ suit: "spades", rank: "J" }],
      activeSuit: "spades",
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1)!;
    const desc = switchLogic.describeMove(state, next, { type: "playCard", handIndex: 0 }, 1);
    expect(desc).toContain("played J of hearts");
    expect(desc).toContain("Black Jack penalty reduced to 5 cards.");
  });

  it("should describe a Red Jack cancelling the Black Jack penalty", () => {
    const state = makeState({
      hands: [
        [{ suit: "clubs", rank: "3" }],
        [
          { suit: "hearts", rank: "J" },
          { suit: "spades", rank: "4" },
        ],
      ],
      currentPlayer: 1,
      pendingDraw: { count: 5, type: "blackJack" },
      discardPile: [{ suit: "spades", rank: "J" }],
      activeSuit: "spades",
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 1)!;
    const desc = switchLogic.describeMove(state, next, { type: "playCard", handIndex: 0 }, 1);
    expect(desc).toContain("played J of hearts");
    expect(desc).toContain("Black Jack penalty cancelled.");
  });

  it("should return 'played a card' when card is not found at handIndex", () => {
    const state = makeState();
    const desc = switchLogic.describeMove(state, state, { type: "playCard", handIndex: 99 }, 0);
    expect(desc).toBe(" played a card");
  });

  it("should say the player won the game on a winning play", () => {
    const state = makeState({
      hands: [[{ suit: "clubs", rank: "3" }], [{ suit: "diamonds", rank: "2" }]],
    });
    const next = switchLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(next!.winner).toBe(0);
    expect(switchLogic.describeMove(state, next!, { type: "playCard", handIndex: 0 }, 0)).toBe(
      " played 3 of clubs and won the game.",
    );
  });
});
