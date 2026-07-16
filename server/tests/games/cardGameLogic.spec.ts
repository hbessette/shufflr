import { describe, expect, it } from "vitest";
import {
  drawTopCard,
  removeCardByHandIndex,
  drawN,
  removeCardsByIndices,
} from "../../src/games/cardGameLogic.ts";
import type { PlayingCard } from "@shufflr/shared";

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

describe("drawTopCard", () => {
  it("returns null for an empty draw pile", () => {
    expect(drawTopCard([])).toBeNull();
  });

  it("returns the last card from a non-empty pile", () => {
    const pile = [C("3"), C("K", "hearts")];
    const result = drawTopCard(pile);
    expect(result).not.toBeNull();
    expect(result!.card).toEqual(C("K", "hearts"));
    expect(result!.nextDrawPile).toHaveLength(1);
  });
});

describe("removeCardByHandIndex", () => {
  it("returns null for a negative index", () => {
    expect(removeCardByHandIndex([C("3")], -1)).toBeNull();
  });

  it("returns null for an index >= hand length", () => {
    expect(removeCardByHandIndex([C("3")], 1)).toBeNull();
  });

  it("removes the card at a valid index", () => {
    const hand = [C("3"), C("K")];
    const result = removeCardByHandIndex(hand, 0);
    expect(result).not.toBeNull();
    expect(result!.card).toEqual(C("3"));
    expect(result!.nextHand).toHaveLength(1);
  });
});

describe("drawN", () => {
  it("stops early when both draw and discard are exhausted", () => {
    const result = drawN(5, [], [], [C("A")]);
    expect(result.hand).toHaveLength(0);
    expect(result.discardPile).toHaveLength(1);
  });

  it("reshuffles discard into draw pile when draw is empty", () => {
    const result = drawN(1, [], [], [C("7"), C("A")]);
    expect(result.hand).toHaveLength(1);
    expect(result.discardPile).toHaveLength(1);
  });

  it("draws multiple cards from the draw pile", () => {
    const result = drawN(2, [], [C("3"), C("K")], [C("A")]);
    expect(result.hand).toHaveLength(2);
    expect(result.drawPile).toHaveLength(0);
  });
});

describe("removeCardsByIndices", () => {
  it("returns null for duplicate indices", () => {
    expect(removeCardsByIndices([C("3"), C("K")], [0, 0])).toBeNull();
  });

  it("returns null for out-of-range indices", () => {
    expect(removeCardsByIndices([C("3")], [5])).toBeNull();
  });

  it("removes cards at valid indices", () => {
    const hand = [C("3"), C("K"), C("A")];
    const result = removeCardsByIndices(hand, [0, 2]);
    expect(result).not.toBeNull();
    expect(result!.cards).toHaveLength(2);
    expect(result!.nextHand).toHaveLength(1);
    expect(result!.nextHand[0]).toEqual(C("K"));
  });
});
