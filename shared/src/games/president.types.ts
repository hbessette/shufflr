import { z } from "zod";
import type { CardRank, PlayingCard } from "./card.types.ts";
import { zCardRank } from "./card.types.ts";

export type PresidentRole = "president" | "vicePresident" | "middler" | "viceToilet" | "toilet";

export type PresidentTradeStep =
  | "presidentRequesting"
  | "presidentReturning"
  | "vpRequesting"
  | "vpReturning";

export interface PresidentOptions {
  /** Playing a 2 as your last card demotes you to toilet regardless of when you went out. */
  twoAsLastCardIsToilet: boolean;
  /** President/Toilet (and VP/ViceToilet in 4+ player games) each get 2 trades instead of 1. */
  doubleTrade: boolean;
}

export const zPresidentOptions = z.object({
  twoAsLastCardIsToilet: z.boolean(),
  doubleTrade: z.boolean(),
});

export const presidentDefaultOptions: PresidentOptions = {
  twoAsLastCardIsToilet: false,
  doubleTrade: false,
};

export interface PresidentState {
  phase: "trading" | "playing" | "finished";
  round: number;
  totalRounds: number;
  hands: PlayingCard[][];
  /** Role for each player (indexed by playerIndex). null during round 0. */
  roles: PresidentRole[] | null;
  /** Players who have gone out this round, in finish order. */
  finishOrder: number[];
  currentPlayer: number;
  /** Current trade step, or null when not in trading phase. */
  tradeStep: PresidentTradeStep | null;
  /** Number of cards that must be played per turn, or null when a new trick is starting. */
  trickSize: number | null;
  /** Rank of the last-played set, or null when leading. */
  trickTopRank: CardRank | null;
  /** Whether each player has passed since the last play (indexed by playerIndex). */
  passedThisTrick: boolean[];
  /** Player who most recently played cards (null at trick start). */
  lastPlayedBy: number | null;
  /** True only before the opening play of a round: must be a single 3 of clubs. */
  mustLeadThreeOfClubs: boolean;
  /** Rule options active for this game. */
  options?: PresidentOptions;
  /** Players who emptied their hand by playing a 2 this round (for twoAsLastCardIsToilet rule). */
  wentOutWith2?: number[];
  /** How many complete trade pairs have been processed for each role this trading phase. */
  completedTrades?: { president: number; vp: number };
}

export interface PresidentView {
  myHand: PlayingCard[];
  handCounts: number[];
  myIndex: number;
  roles: PresidentRole[] | null;
  phase: "trading" | "playing" | "finished";
  tradeStep: PresidentTradeStep | null;
  currentPlayer: number;
  trickSize: number | null;
  trickTopRank: CardRank | null;
  passedThisTrick: boolean[];
  lastPlayedBy: number | null;
  finishOrder: number[];
  round: number;
  totalRounds: number;
  /** True only before the opening play of a round: must be a single 3 of clubs. */
  mustLeadThreeOfClubs: boolean;
  options: PresidentOptions;
  completedTrades: { president: number; vp: number };
}

export type PresidentMove = z.infer<typeof zPresidentMove>;
export const zPresidentMove = z.discriminatedUnion("type", [
  z.object({ type: z.literal("requestCard"), rank: zCardRank }),
  z.object({ type: z.literal("returnCard"), handIndex: z.number().int().nonnegative() }),
  z.object({
    type: z.literal("playCards"),
    handIndices: z.array(z.number().int().nonnegative()).min(1),
  }),
  z.object({ type: z.literal("pass") }),
]);
