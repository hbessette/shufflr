import { z } from "zod";
import type { PlayingCard, StandardCardSuit } from "./card.types.ts";
import { zStandardCardSuit } from "./card.types.ts";

export interface SwitchState {
  hands: PlayingCard[][];
  drawPile: PlayingCard[];
  discardPile: PlayingCard[];
  currentPlayer: number;
  /** The suit that must be matched (may differ from top card's suit when an Ace was played) */
  activeSuit: StandardCardSuit;
  /** 1 = clockwise, -1 = counter-clockwise */
  direction: 1 | -1;
  /**
   * Accumulated draw penalty from stacked 2s or Black Jacks.
   * The next player must either draw this many cards or stack another matching card.
   */
  pendingDraw: { count: number; type: "draw2" | "blackJack" } | null;
  winner: number | null;
}

export interface SwitchView {
  myHand: PlayingCard[];
  handCounts: number[];
  discardTop: PlayingCard;
  drawPileCount: number;
  currentPlayer: number;
  activeSuit: StandardCardSuit;
  direction: 1 | -1;
  pendingDraw: { count: number; type: "draw2" | "blackJack" } | null;
  winner: number | null;
  myIndex: number;
}

export type SwitchMove = z.infer<typeof zSwitchMove>;
export const zSwitchMove = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("playCard"),
    handIndex: z.number().int().nonnegative(),
    declaredSuit: zStandardCardSuit.optional(),
  }),
  z.object({ type: z.literal("draw") }),
]);
