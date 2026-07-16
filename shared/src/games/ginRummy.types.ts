import { z } from "zod";
import type { PlayingCard } from "./card.types.ts";

export interface GinRummyOptions {
  /**
   * Which seat (0 or 1) should deal first. "random" picks a random seat.
   * Defaults to 0 if omitted.
   */
  initialDealer?: number | "random";
}

export const zGinRummyOptions = z.object({
  initialDealer: z.union([z.number().int().min(0).max(1), z.literal("random")]).optional(),
});

export const ginRummyDefaultOptions: GinRummyOptions = {};

/** Result of a completed round, included in state for display. */
export interface GinRummyRoundResult {
  knocker: number;
  isGin: boolean;
  knockerMelds: PlayingCard[][];
  knockerDeadwood: PlayingCard[];
  opponentMelds: PlayingCard[][];
  opponentLayoffs: PlayingCard[];
  opponentDeadwood: PlayingCard[];
  knockerDeadwoodValue: number;
  opponentDeadwoodValue: number;
  pointsScored: number;
  roundWinner: number;
}

export interface GinRummyState {
  phase: "draw" | "discard" | "finished";
  hands: PlayingCard[][];
  drawPile: PlayingCard[];
  discardPile: PlayingCard[];
  currentPlayer: number;
  scores: [number, number];
  dealer: number;
  /** True when the current player drew from the discard pile this turn. */
  drewFromDiscard: boolean;
  lastRoundResult: GinRummyRoundResult | null;
}

export interface GinRummyView {
  phase: "draw" | "discard" | "finished";
  myHand: PlayingCard[];
  /** Indices of myHand cards that belong to the best meld arrangement. */
  myMeldedHandIndices: number[];
  myDeadwoodValue: number;
  /** Discard-phase only: hand indices that, if discarded, leave deadwood ≤ 10. */
  knockableHandIndices: number[];
  opponentHandCount: number;
  drawPileCount: number;
  discardTop: PlayingCard | null;
  currentPlayer: number;
  myIndex: number;
  scores: [number, number];
  dealer: number;
  drewFromDiscard: boolean;
  lastRoundResult: GinRummyRoundResult | null;
}

export type GinRummyMove = z.infer<typeof zGinRummyMove>;
export const zGinRummyMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("drawStock") }),
  z.object({ type: z.literal("drawDiscard") }),
  z.object({ type: z.literal("discard"), handIndex: z.number().int().min(0) }),
  z.object({ type: z.literal("knock"), handIndex: z.number().int().min(0) }),
]);
