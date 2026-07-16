import { z } from "zod";
import type { PlayingCard, StandardCardSuit, SheddingMove } from "./card.types.ts";
import { zSheddingMove } from "./card.types.ts";

export interface CrazyEightsOptions {
  /** Number of standard 52-card decks to shuffle together. Must be 1–4. Defaults to 1. */
  deckCount: number;
}

export const zCrazyEightsOptions = z.object({
  deckCount: z.number().int().min(1).max(4),
});

export const crazyEightsDefaultOptions: CrazyEightsOptions = {
  deckCount: 1,
};

export interface CrazyEightsState {
  hands: PlayingCard[][];
  drawPile: PlayingCard[];
  discardPile: PlayingCard[];
  currentPlayer: number;
  /** The suit that must be matched (may differ from top card's suit when an 8 was played) */
  activeSuit: StandardCardSuit;
  /** Index of the winning player, or null if the game is still in progress */
  winner: number | null;
}

export interface CrazyEightsView {
  myHand: PlayingCard[];
  handCounts: number[];
  discardTop: PlayingCard;
  drawPileCount: number;
  currentPlayer: number;
  activeSuit: StandardCardSuit;
  winner: number | null;
  myIndex: number;
}

export type CrazyEightsMove = SheddingMove;
export const zCrazyEightsMove = zSheddingMove;
