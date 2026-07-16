/**
 * Covers the `return null` fallthrough branches in euchreBotMove and
 * ginRummyBotMove for unrecognized / terminal phases.
 */
import { describe, expect, it } from "vitest";
import { botMoveGenerators } from "../../src/games/botMoves.ts";
import type { EuchreState, GinRummyState, PlayingCard } from "@shufflr/shared";

function card(rank: PlayingCard["rank"], suit: PlayingCard["suit"]): PlayingCard {
  return { rank, suit };
}

describe("euchreBotMove — returns null for unrecognized phase", () => {
  it("returns null when phase is 'finished'", () => {
    const state: Partial<EuchreState> = {
      phase: "finished",
      hands: [[], [], [], []],
      currentPlayer: 0,
    };
    expect(botMoveGenerators.euchre(state as EuchreState)).toBeNull();
  });
});

describe("ginRummyBotMove — returns null for unrecognized phase", () => {
  it("returns null when phase is 'finished'", () => {
    const state: Partial<GinRummyState> = {
      phase: "finished",
      hands: [[card("A", "clubs")], [card("K", "spades")]],
      currentPlayer: 0,
    };
    expect(botMoveGenerators.ginRummy(state as GinRummyState)).toBeNull();
  });
});
