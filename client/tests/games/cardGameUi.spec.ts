import { describe, expect, it } from "vitest";
import type { CrazyEightsView, SwitchView } from "@shufflr/shared";
import {
  crazyEightsValidHandIndices,
  playersForTable,
  switchCanPlay,
  switchValidHandIndices,
} from "../../src/games/cardGameUi.ts";
import {
  OPPONENT_STACK_MAX_VISIBLE,
  opponentVisibleBackCount,
} from "../../src/games/cardTableUi.ts";

describe("cardGameUi", () => {
  it("crazyEightsValidHandIndices marks eights and suit/rank matches", () => {
    const view: CrazyEightsView = {
      myHand: [
        { suit: "clubs", rank: "3" },
        { suit: "spades", rank: "8" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [3, 4],
      discardTop: { suit: "diamonds", rank: "K" },
      drawPileCount: 5,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: null,
      myIndex: 0,
    };
    const indices = crazyEightsValidHandIndices(view);
    expect(indices).toContain(1);
    expect(indices).toContain(2);
    expect(indices).not.toContain(0);
  });

  it("crazyEightsValidHandIndices returns empty when winner is set", () => {
    const view: CrazyEightsView = {
      myHand: [{ suit: "diamonds", rank: "K" }],
      handCounts: [1, 0],
      discardTop: { suit: "diamonds", rank: "3" },
      drawPileCount: 5,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: 1,
      myIndex: 0,
    };
    expect(crazyEightsValidHandIndices(view)).toStrictEqual([]);
  });

  it("switchValidHandIndices respects pending draw2", () => {
    const view: SwitchView = {
      myHand: [
        { suit: "hearts", rank: "3" },
        { suit: "clubs", rank: "2" },
      ],
      handCounts: [2, 5],
      discardTop: { suit: "spades", rank: "2" },
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "spades",
      direction: 1,
      pendingDraw: { count: 2, type: "draw2" },
      winner: null,
      myIndex: 0,
    };
    expect(switchValidHandIndices(view)).toStrictEqual([1]);
  });

  it("switchValidHandIndices returns empty when winner is set", () => {
    const view: SwitchView = {
      myHand: [{ suit: "spades", rank: "K" }],
      handCounts: [1, 0],
      discardTop: { suit: "spades", rank: "3" },
      drawPileCount: 5,
      currentPlayer: 0,
      activeSuit: "spades",
      direction: 1,
      pendingDraw: null,
      winner: 0,
      myIndex: 0,
    };
    expect(switchValidHandIndices(view)).toStrictEqual([]);
  });

  it("switchCanPlay allows Black Jack or Red Jack during blackJack pending", () => {
    const top = { suit: "spades" as const, rank: "J" as const };
    const viewBase: SwitchView = {
      myHand: [],
      handCounts: [],
      discardTop: top,
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "spades",
      direction: 1,
      pendingDraw: { count: 5, type: "blackJack" },
      winner: null,
      myIndex: 0,
    };
    expect(switchCanPlay({ suit: "clubs", rank: "J" }, viewBase, top)).toBe(true);
    expect(switchCanPlay({ suit: "hearts", rank: "J" }, viewBase, top)).toBe(true);
    expect(switchCanPlay({ suit: "diamonds", rank: "J" }, viewBase, top)).toBe(true);
    expect(switchCanPlay({ suit: "spades", rank: "K" }, viewBase, top)).toBe(false);
    expect(switchCanPlay({ suit: "hearts", rank: "3" }, viewBase, top)).toBe(false);
  });

  it("switchCanPlay allows Ace regardless of active suit (no pending)", () => {
    const top = { suit: "clubs" as const, rank: "5" as const };
    const view: SwitchView = {
      myHand: [],
      handCounts: [],
      discardTop: top,
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "clubs",
      direction: 1,
      pendingDraw: null,
      winner: null,
      myIndex: 0,
    };
    expect(switchCanPlay({ suit: "hearts", rank: "A" }, view, top)).toBe(true);
  });

  it("switchCanPlay allows rank match regardless of suit", () => {
    const top = { suit: "clubs" as const, rank: "5" as const };
    const view: SwitchView = {
      myHand: [],
      handCounts: [],
      discardTop: top,
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "clubs",
      direction: 1,
      pendingDraw: null,
      winner: null,
      myIndex: 0,
    };
    expect(switchCanPlay({ suit: "hearts", rank: "5" }, view, top)).toBe(true);
    expect(switchCanPlay({ suit: "hearts", rank: "K" }, view, top)).toBe(false);
  });

  it("playersForTable rotates correctly", () => {
    const players = [
      { username: "a", display: "A", createdAt: new Date() },
      { username: "b", display: "B", createdAt: new Date() },
      { username: "c", display: "C", createdAt: new Date() },
    ];
    const rotated = playersForTable(players, 1);
    expect(rotated[0].username).toBe("b");
    expect(rotated[1].username).toBe("c");
    expect(rotated[2].username).toBe("a");
  });

  it("playersForTable returns unmodified for out-of-range index", () => {
    const players = [
      { username: "a", display: "A", createdAt: new Date() },
      { username: "b", display: "B", createdAt: new Date() },
    ];
    expect(playersForTable(players, -1)).toBe(players);
    expect(playersForTable(players, 5)).toBe(players);
  });
});

describe("cardTableUi", () => {
  it("caps visible opponent backs at OPPONENT_STACK_MAX_VISIBLE", () => {
    expect(OPPONENT_STACK_MAX_VISIBLE).toBe(8);
    expect(opponentVisibleBackCount(0)).toBe(0);
    expect(opponentVisibleBackCount(3)).toBe(3);
    expect(opponentVisibleBackCount(8)).toBe(8);
    expect(opponentVisibleBackCount(12)).toBe(8);
  });
});
