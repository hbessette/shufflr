import { zGameKey, zUserAuth } from "@shufflr/shared";
import type {
  AchievementEntry,
  EloHistoryEntry,
  GameStats,
  PlayerGameEntry,
  TotalStats,
} from "@shufflr/shared";
import { z } from "zod";
import type { Request } from "express";
import type { RestAPI } from "../types.ts";
import { checkAuth, getUserByUsername } from "../services/auth.service.ts";
import {
  addTimePlayed,
  getEloHistory,
  getPlayerStats,
  toggleStatsPrivacy,
} from "../services/playerStats.service.ts";
import { getAchievementsForUser } from "../services/achievement.service.ts";
import type { PlayerStatsRecord } from "../models.ts";

type UsernameParams = { username: string };
type GameParams = { username: string; gameKey: string };

const zOptionalAuth = z.object({
  authUsername: z.string().optional(),
  authPassword: z.string().optional(),
});

/**
 * Returns true if the requester is allowed to view the stats record.
 * When stats are public, always returns true.
 * When stats are private, the requester must supply matching credentials
 * via `authUsername` and `authPassword` query parameters.
 */
async function checkStatsAccess(
  statsRecord: PlayerStatsRecord,
  owner: { userId: string },
  req: Request,
): Promise<boolean> {
  if (!statsRecord.statsPrivate) return true;

  const query = zOptionalAuth.safeParse(req.query);
  if (!query.success) return false;

  const { authUsername, authPassword } = query.data;
  if (!authUsername || !authPassword) return false;

  const requester = await checkAuth({ username: authUsername, password: authPassword });
  return requester?.userId === owner.userId;
}

/**
 * GET  achievement list for the player
 */
export const getAchievements: RestAPI<AchievementEntry[], UsernameParams> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const statsRecord = await getPlayerStats(user.userId);
  if (statsRecord && !(await checkStatsAccess(statsRecord, user, req))) {
    res.status(403).send({ error: "These stats are private" });
    return;
  }

  const achievements = await getAchievementsForUser(user.userId);
  res.send(achievements);
};

/**
 * GET /api/stats/:username
 *
 * Returns aggregate stats (totals across all game types) for a player.
 */
export const getAggregateStats: RestAPI<TotalStats, UsernameParams> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const statsRecord = await getPlayerStats(user.userId);
  if (!statsRecord) {
    res.status(404).send({ error: "No stats found for this player" });
    return;
  }

  if (!(await checkStatsAccess(statsRecord, user, req))) {
    res.status(403).send({ error: "These stats are private" });
    return;
  }

  res.send(statsRecord.totals);
};

/**
 * GET /api/stats/:username/games
 *
 * Returns a list of every game type the player has stats recorded for,
 * including their per-game stats for each.
 */
export const getGameList: RestAPI<PlayerGameEntry[], UsernameParams> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const statsRecord = await getPlayerStats(user.userId);
  if (!statsRecord) {
    res.status(404).send({ error: "No stats found for this player" });
    return;
  }

  if (!(await checkStatsAccess(statsRecord, user, req))) {
    res.status(403).send({ error: "These stats are private" });
    return;
  }

  res.send(buildGameList(statsRecord.byGame));
};

/**
 * GET /api/stats/:username/:gameKey
 *
 * Returns per-game stats for a specific game type for a player.
 */
export const getGameStats: RestAPI<GameStats, GameParams> = async (req, res) => {
  const parsedKey = zGameKey.safeParse(req.params.gameKey);
  if (!parsedKey.success) {
    res.status(400).send({ error: "Unknown game type" });
    return;
  }

  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const statsRecord = await getPlayerStats(user.userId);
  if (!statsRecord) {
    res.status(404).send({ error: "No stats found for this player" });
    return;
  }

  if (!(await checkStatsAccess(statsRecord, user, req))) {
    res.status(403).send({ error: "These stats are private" });
    return;
  }

  const gameStats = statsRecord.byGame[parsedKey.data];
  if (!gameStats) {
    res.status(404).send({ error: "No stats found for this player and game type" });
    return;
  }

  res.send(gameStats);
};

/**
 * GET /api/stats/:username/:gameKey/elo-history
 *
 * Returns the player's end-of-day ELO history for a specific game type,
 * sorted ascending by date.
 */
export const getEloHistoryForGame: RestAPI<EloHistoryEntry[], GameParams> = async (req, res) => {
  const parsedKey = zGameKey.safeParse(req.params.gameKey);
  if (!parsedKey.success) {
    res.status(400).send({ error: "Unknown game type" });
    return;
  }

  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const statsRecord = await getPlayerStats(user.userId);
  if (statsRecord && !(await checkStatsAccess(statsRecord, user, req))) {
    res.status(403).send({ error: "These stats are private" });
    return;
  }

  const history = await getEloHistory(user.userId, parsedKey.data);
  res.send(history);
};

/**
 * POST /api/stats/:username/privacy
 *
 * Toggles the privacy flag on the player's stats. The requesting user must
 * supply their own credentials and must match the :username in the route.
 * Body: { auth: { username, password } }
 * Response: { statsPrivate: boolean } — the new value of the flag
 */
export const postTogglePrivacy: RestAPI<{ statsPrivate: boolean }, UsernameParams> = async (
  req,
  res,
) => {
  const body = z.object({ auth: zUserAuth }).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  if (body.data.auth.username !== req.params.username) {
    res.status(403).send({ error: "Cannot change another player's privacy settings" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  const statsPrivate = await toggleStatsPrivacy(user.userId);
  res.send({ statsPrivate });
};

/**
 * POST /api/stats/:username/:gameKey/time-played
 *
 * Adds seconds spent on the game page to the player's time played for that game type.
 * Body: { seconds: number }
 */
export const postTimePlayed: RestAPI<unknown, GameParams> = async (req, res) => {
  const parsedKey = zGameKey.safeParse(req.params.gameKey);
  if (!parsedKey.success) {
    res.status(400).send({ error: "Unknown game type" });
    return;
  }

  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const seconds: unknown = (req.body as Record<string, unknown>).seconds;
  if (typeof seconds !== "number" || seconds < 0) {
    res.status(400).send({ error: "Body must include a non-negative number field 'seconds'" });
    return;
  }

  await addTimePlayed(user.userId, parsedKey.data, seconds);
  res.sendStatus(204);
};

function buildGameList(byGame: PlayerStatsRecord["byGame"]): PlayerGameEntry[] {
  return (Object.entries(byGame) as [PlayerGameEntry["gameKey"], GameStats][]).map(
    ([gameKey, stats]) => ({ gameKey, stats }),
  );
}
