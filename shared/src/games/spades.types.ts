import { z } from "zod";
import type { StandardCardSuit, PlayingCard } from "./card.types.ts";

export interface SpadesState {
  phase: "bidding" | "playing" | "finished";
  /** 13 cards per player */
  hands: PlayingCard[][];
  /** Points for each team: scores[0] = P0+P2, scores[1] = P1+P3 */
  scores: [number, number];
  /** Accumulated overtrick "bags" per team (every 10 bags = -100 penalty) */
  bags: [number, number];
  dealer: number;
  currentPlayer: number;
  /** null = player has not bid yet this round */
  bids: (number | null)[];
  trickLeader: number;
  /** Card each player has played this trick, indexed by playerIndex. null = not yet played. */
  currentTrick: (PlayingCard | null)[];
  /** Suit of the first card played this trick. null = trick not started. */
  ledSuit: StandardCardSuit | null;
  /** Tricks won this round per player */
  tricksWon: number[];
  /** Whether spades have been played on a non-spade led trick (enables leading spades) */
  spadesBroken: boolean;
}

export interface SpadesView {
  phase: "bidding" | "playing" | "finished";
  myHand: PlayingCard[];
  handCounts: number[];
  myIndex: number;
  scores: [number, number];
  bags: [number, number];
  dealer: number;
  currentPlayer: number;
  /** null = not yet bid this round */
  bids: (number | null)[];
  trickLeader: number;
  currentTrick: (PlayingCard | null)[];
  ledSuit: StandardCardSuit | null;
  tricksWon: number[];
  spadesBroken: boolean;
}

export type SpadesMove = z.infer<typeof zSpadesMove>;
export const zSpadesMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bid"), amount: z.number().int().min(0).max(13) }),
  z.object({ type: z.literal("playCard"), handIndex: z.number().int().nonnegative() }),
]);
