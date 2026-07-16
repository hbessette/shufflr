import type { APIResponse } from "../util/types.ts";
import { api, exceptionToErrorMsg } from "./api.ts";
import type {
  AchievementEntry,
  EloHistoryEntry,
  ErrorMsg,
  GameKey,
  PlayerGameEntry,
  UserAuth,
} from "@shufflr/shared";

const STATS_API_URL = `/api/stats`;

/**
 * Gets achievement list for a player by username.
 *
 * @param username - The player's username
 * @returns The list of achievements with unlocked state and progress, or an error message
 */
export const getAchievements = async (username: string): APIResponse<AchievementEntry[]> => {
  try {
    const res = await api.get<AchievementEntry[] | ErrorMsg>(
      `${STATS_API_URL}/${encodeURIComponent(username)}/achievements`,
    );
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Reports seconds spent on the game page for a specific game type.
 * Fire-and-forget: errors are swallowed so they don't disrupt navigation.
 *
 * @param username - The player's username
 * @param gameKey - The game type
 * @param seconds - Number of seconds spent on the page
 */
export const reportTimePlayed = (username: string, gameKey: GameKey, seconds: number): void => {
  api
    .post(`${STATS_API_URL}/${encodeURIComponent(username)}/${gameKey}/time-played`, { seconds })
    .catch(() => {});
};

/**
 * Gets per-game stats entries for every game type the player has played.
 * Pass auth to access private stats (owner only).
 *
 * @param username - The player's username
 * @param auth - Optional credentials; required when stats are private and caller is the owner
 * @returns Array of { gameKey, stats } entries, or an error message
 */
export const getGameList = async (
  username: string,
  auth?: UserAuth,
): APIResponse<PlayerGameEntry[]> => {
  try {
    const params = auth ? { authUsername: auth.username, authPassword: auth.password } : undefined;
    const res = await api.get<PlayerGameEntry[] | ErrorMsg>(
      `${STATS_API_URL}/${encodeURIComponent(username)}/games`,
      { params },
    );
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Gets the ELO history for a specific game type, sorted ascending by date.
 * Pass auth to access private stats (owner only).
 *
 * @param username - The player's username
 * @param gameKey - The game type
 * @param auth - Optional credentials; required when stats are private and caller is the owner
 * @returns Array of { date, elo } entries, or an error message
 */
export const getEloHistory = async (
  username: string,
  gameKey: GameKey,
  auth?: UserAuth,
): APIResponse<EloHistoryEntry[]> => {
  try {
    const params = auth ? { authUsername: auth.username, authPassword: auth.password } : undefined;
    const res = await api.get<EloHistoryEntry[] | ErrorMsg>(
      `${STATS_API_URL}/${encodeURIComponent(username)}/${gameKey}/elo-history`,
      { params },
    );
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};

/**
 * Toggles the privacy flag on the player's stats. Only the owner can call this.
 * Returns the new value of statsPrivate.
 *
 * @param username - The player's username
 * @param auth - The owner's credentials
 * @returns { statsPrivate: boolean } with the new value, or an error message
 */
export const toggleStatsPrivacy = async (
  username: string,
  auth: UserAuth,
): APIResponse<{ statsPrivate: boolean }> => {
  try {
    const res = await api.post<{ statsPrivate: boolean } | ErrorMsg>(
      `${STATS_API_URL}/${encodeURIComponent(username)}/privacy`,
      { auth },
    );
    return res.data;
  } catch (error) {
    return exceptionToErrorMsg(error);
  }
};
