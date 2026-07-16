import { z } from "zod";
import type { PlayingCard, StandardCardSuit } from "./card.types.ts";
import { zStandardCardSuit } from "./card.types.ts";

export interface PinochleState {
  phase: "bidding" | "declareTrump" | "playing" | "finished";
  hands: PlayingCard[][];
  scores: [number, number];
  dealer: number;
  currentPlayer: number;

  /** Highest bid so far; initialised to 19 so the minimum valid bid is 20. */
  currentHighBid: number;
  highBidder: number | null;
  /** Which of the four seats have passed this round. */
  hasPassed: boolean[];

  trumpSuit: StandardCardSuit | null;
  /** Meld points per player, computed when trump is declared. */
  meldByPlayer: number[];

  trickLeader: number;
  currentTrick: (PlayingCard | null)[];
  ledSuit: StandardCardSuit | null;
  /** Tricks taken by each individual player this round. */
  tricksWon: number[];
  /** Counter-card points (A/10/K = 1 each) captured by each team this round. */
  countersWon: [number, number];
  /** Seat index of the player who won the last trick (for the +1 bonus). */
  lastTrickWinner: number | null;
}

export interface PinochleView {
  phase: "bidding" | "declareTrump" | "playing" | "finished";
  myHand: PlayingCard[];
  handCounts: number[];
  myIndex: number;
  scores: [number, number];
  dealer: number;
  currentPlayer: number;

  currentHighBid: number;
  highBidder: number | null;
  hasPassed: boolean[];

  trumpSuit: StandardCardSuit | null;
  meldByPlayer: number[];

  trickLeader: number;
  currentTrick: (PlayingCard | null)[];
  ledSuit: StandardCardSuit | null;
  tricksWon: number[];
  countersWon: [number, number];
}

export type PinochleMove = z.infer<typeof zPinochleMove>;
export const zPinochleMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bid"), amount: z.number().int().min(20) }),
  z.object({ type: z.literal("pass") }),
  z.object({ type: z.literal("declareTrump"), suit: zStandardCardSuit }),
  z.object({ type: z.literal("playCard"), handIndex: z.number().int().nonnegative() }),
]);
