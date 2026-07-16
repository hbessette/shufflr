import { z } from "zod";
import { type SafeUserInfo } from "./user.types.ts";

/**
 * Represents game information needed to load the game page
 * - `gameId`: database key
 * - `type`: picks which game this is
 * - `status`: whether the game is waiting, active, or done
 * - `chat`: id for the game's chat
 * - `players`: active players for the game
 * - `createdAt`: when the game was created
 * - `createdBy`: username of the person who created the game
 * - `minPlayers`: the minimum number of players required to start the game
 */
export interface GameInfo {
  gameId: string;
  type: GameKey;
  status: "waiting" | "active" | "done";
  chat: string;
  players: SafeUserInfo[];
  createdAt: Date;
  createdBy: SafeUserInfo;
  minPlayers: number;
}

/**
 * Represents game information needed to load a view of a game, which may or
 * may not be in progress.
 * - `gameId`: database key
 * - `view`: null if the game is still in a waiting-room state, or the game
 *   view object
 * - `players`: currently active players for the game
 */
export interface GamePlayInfo {
  gameId: string;
  view: TaggedGameView | null;
  players: SafeUserInfo[];
}

/*** TYPES USED IN THE GAMES API ***/

export type GameMakeMovePayload = z.infer<typeof zGameMakeMovePayload>;
export const zGameMakeMovePayload = z.object({
  gameId: z.string(),
  move: z.unknown(),
});

/*** INDIVIDUAL GAME TYPES ***/
import type { NimView } from "./games/nim.types.ts";
export * from "./games/nim.types.ts";

import type { GuessView } from "./games/guess.types.ts";
export * from "./games/guess.types.ts";

import type { CrazyEightsView } from "./games/crazyEights.types.ts";
export * from "./games/crazyEights.types.ts";

import type { SwitchView } from "./games/switch.types.ts";
export * from "./games/switch.types.ts";

import type { PresidentView } from "./games/president.types.ts";
export * from "./games/president.types.ts";

import type { EuchreView } from "./games/euchre.types.ts";
export * from "./games/euchre.types.ts";

import type { PinochleView } from "./games/pinochle.types.ts";
export * from "./games/pinochle.types.ts";

import type { SpadesView } from "./games/spades.types.ts";
export * from "./games/spades.types.ts";

import type { GinRummyView } from "./games/ginRummy.types.ts";
export * from "./games/ginRummy.types.ts";

export * from "./games/card.types.ts";

/**
 * A GameKey selects which game is being played. There needs to be exactly one
 * key for each game. See README.md for the operations that are required to
 * add a new game.
 */
export type GameKey = z.infer<typeof zGameKey>;
export const zGameKey = z.union([
  z.literal("nim"),
  z.literal("guess"),
  z.literal("crazyEights"),
  z.literal("switch"),
  z.literal("president"),
  z.literal("euchre"),
  z.literal("pinochle"),
  z.literal("spades"),
  z.literal("ginRummy"),
]);

/**
 * Player count limits for each game type.
 * `max: null` means the game has no upper limit.
 */
export const gamePlayerLimits: Record<GameKey, { min: number; max: number | null }> = {
  nim: { min: 2, max: 2 },
  guess: { min: 2, max: null },
  crazyEights: { min: 2, max: 5 },
  switch: { min: 2, max: 4 },
  president: { min: 3, max: 6 },
  euchre: { min: 4, max: 4 },
  pinochle: { min: 4, max: 4 },
  spades: { min: 4, max: 4 },
  ginRummy: { min: 2, max: 2 },
};

/**
 * Payload sent by a client when joining the matchmaking queue.
 * - `gameKey`: which game to queue for
 * - `playerCount`: how many players should be in the match (min 2, defaults to 2)
 */
export type JoinQueuePayload = z.infer<typeof zJoinQueuePayload>;
export const zJoinQueuePayload = z.object({
  gameKey: zGameKey,
  playerCount: z.number().int().min(2).default(2),
});

/**
 * The TaggedGameView type allows the views for different game to be
 * distinguished.
 *
 * Each game should have a tagged game view. The `type` should be the game's
 * GameKey, and the `view` should be the type of the games view.
 */
export type TaggedGameView =
  | { type: "nim"; view: NimView }
  | { type: "guess"; view: GuessView }
  | { type: "crazyEights"; view: CrazyEightsView }
  | { type: "switch"; view: SwitchView }
  | { type: "president"; view: PresidentView }
  | { type: "euchre"; view: EuchreView }
  | { type: "pinochle"; view: PinochleView }
  | { type: "spades"; view: SpadesView }
  | { type: "ginRummy"; view: GinRummyView };
