import { z } from "zod";
import type { SafeUserInfo } from "./user.types.ts";
import { type GameKey, zGameKey } from "./game.types.ts";

// what the client sees for a lobby
export type LobbyStatus = "waiting" | "in_progress" | "finished";

export interface LobbyInfo {
  lobbyId: string;
  communityId: string;
  createdBy: SafeUserInfo;
  gameType: GameKey;
  maxPlayers: number;
  players: SafeUserInfo[];
  status: LobbyStatus;
  gameId?: string;
  createdAt: Date;
  /** Game-specific rule options chosen at lobby creation. */
  options?: unknown;
}

export type CreateLobbyPayload = z.infer<typeof zCreateLobbyPayload>;
export const zCreateLobbyPayload = z.object({
  communityId: z.string().uuid(),
  gameType: zGameKey,
  maxPlayers: z.number().int().min(2).max(4),
  /** Game-specific rule options (validated by the game logic itself). */
  options: z.unknown().optional(),
});
