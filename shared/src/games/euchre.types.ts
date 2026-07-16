import { z } from "zod";
import type { CardSuit, PlayingCard } from "./card.types.ts";
import { zStandardCardSuit } from "./card.types.ts";

export interface EuchreOptions {
  /** When all players pass in bidding round 2, re-deal instead of forcing the dealer to call. */
  noStickTheDealer: boolean;
  /**
   * Which seat (0–3) should deal first. "random" picks a random seat.
   * Defaults to 0 if omitted.
   */
  initialDealer?: number | "random";
}

export const zEuchreOptions = z.object({
  noStickTheDealer: z.boolean(),
  initialDealer: z.union([z.number().int().min(0).max(3), z.literal("random")]).optional(),
});

export const euchreDefaultOptions: EuchreOptions = {
  noStickTheDealer: false,
};

export interface EuchreState {
  phase: "bidding1" | "discarding" | "bidding2" | "playing" | "finished";
  /** 5 cards per player (or 6 for dealer during discarding phase). */
  hands: PlayingCard[][];
  /** Points for each team: scores[0] = P0+P2, scores[1] = P1+P3. */
  scores: [number, number];
  dealer: number;
  currentPlayer: number;
  /** The face-up card offered in bidding round 1. */
  upCard: PlayingCard | null;
  trumpSuit: CardSuit | null;
  /** Which team called trump (0 or 1), or null before trump is called. */
  callerTeam: number | null;
  /** Who leads the current trick. */
  trickLeader: number;
  /** Card each player has played this trick, indexed by playerIndex. null = not yet played. */
  currentTrick: (PlayingCard | null)[];
  /** Effective suit of the first card played this trick. null = trick not started. */
  ledSuit: CardSuit | null;
  /** Tricks won this round: tricksWon[0] = team0, tricksWon[1] = team1. */
  tricksWon: [number, number];
  /** Passes in the current bidding phase; 4 = all passed. */
  passCount: number;
  /** Rule options active for this game. */
  options?: EuchreOptions;
}

export interface EuchreView {
  phase: "bidding1" | "discarding" | "bidding2" | "playing" | "finished";
  myHand: PlayingCard[];
  handCounts: number[];
  myIndex: number;
  scores: [number, number];
  dealer: number;
  currentPlayer: number;
  upCard: PlayingCard | null;
  trumpSuit: CardSuit | null;
  callerTeam: number | null;
  trickLeader: number;
  currentTrick: (PlayingCard | null)[];
  ledSuit: CardSuit | null;
  tricksWon: [number, number];
  options: EuchreOptions;
}

export type EuchreMove = z.infer<typeof zEuchreMove>;
export const zEuchreMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("orderUp") }),
  z.object({ type: z.literal("pass") }),
  z.object({ type: z.literal("callSuit"), suit: zStandardCardSuit }),
  z.object({ type: z.literal("discard"), handIndex: z.number().int().nonnegative() }),
  z.object({ type: z.literal("playCard"), handIndex: z.number().int().nonnegative() }),
]);
