import { z } from "zod";

export type CardSuit = "clubs" | "diamonds" | "hearts" | "spades" | "joker";
export const zCardSuit = z.enum(["clubs", "diamonds", "hearts", "spades", "joker"]);
export type StandardCardSuit = Exclude<CardSuit, "joker">;
export const zStandardCardSuit = z.enum(["clubs", "diamonds", "hearts", "spades"]);

export type CardRank = z.infer<typeof zCardRank>;
export const zCardRank = z.enum([
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
  "JOKER",
]);

export const STANDARD_SUITS: readonly StandardCardSuit[] = [
  "clubs",
  "diamonds",
  "hearts",
  "spades",
];
export const STANDARD_RANKS: readonly CardRank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

export interface PlayingCard {
  suit: CardSuit;
  rank: CardRank;
}
export const zPlayingCard = z.object({
  suit: zCardSuit,
  rank: zCardRank,
});

/**
 * Shared move type for shedding-style card games (Crazy Eights, Switch, etc.).
 * A player either plays a card from their hand or draws from the deck.
 */
export type SheddingMove = z.infer<typeof zSheddingMove>;
export const zSheddingMove = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("playCard"),
    handIndex: z.number().int().nonnegative(),
    declaredSuit: zStandardCardSuit.optional(),
  }),
  z.object({ type: z.literal("draw") }),
]);
