import type {
  GameKey,
  LeaderboardEntry,
  LeaderboardPage,
  LeaderboardSnapshot,
  UserRankContext,
} from "@shufflr/shared";
import { zGameKey } from "@shufflr/shared";
import { PlayerStatsRepo, UserRepo } from "../repository.ts";
import type { PlayerStatsRecord } from "../models.ts";

export const PAGE_SIZE = 10;
const NEARBY_WINDOW = 2;

const GAME_KEYS = zGameKey.options.map((o) => o.value);

interface RankedEntry extends LeaderboardEntry {
  userId: string;
}

/**
 * Builds a sorted, ranked list from pre-scored entries using a pre-fetched
 * display-name map. No DB calls — pure computation.
 */
function buildRanked(
  scored: { userId: string; value: number }[],
  displayMap: Map<string, string>,
): RankedEntry[] {
  return scored
    .slice()
    .sort((a, b) => b.value - a.value)
    .map(({ userId, value }, i) => ({
      rank: i + 1,
      userId,
      username: displayMap.get(userId) ?? userId,
      value,
    }));
}

/** Strips the internal `userId` field, returning a public `LeaderboardEntry`. */
function toEntry({ rank, username, value }: RankedEntry): LeaderboardEntry {
  return { rank, username, value };
}

/**
 * Slices a fully ranked list into the requested page and returns it alongside
 * the total entry count so the client can compute the number of pages.
 */
function toPage(ranked: RankedEntry[], page: number): LeaderboardPage {
  const start = (page - 1) * PAGE_SIZE;
  return {
    entries: ranked.slice(start, start + PAGE_SIZE).map(toEntry),
    total: ranked.length,
  };
}

/**
 * Finds the given user in a fully ranked list and returns their rank, value,
 * and up to `NEARBY_WINDOW` neighbours above and below them. Returns
 * `undefined` if the user has no entry in this leaderboard.
 */
function getUserContext(ranked: RankedEntry[], userId: string): UserRankContext | undefined {
  const idx = ranked.findIndex((e) => e.userId === userId);
  if (idx === -1) return undefined;
  const entry = ranked[idx];
  const start = Math.max(0, idx - NEARBY_WINDOW);
  const end = Math.min(ranked.length, idx + NEARBY_WINDOW + 1);
  const nearby = ranked
    .slice(start, end)
    .filter((e) => e.userId !== userId)
    .map(toEntry);
  return { rank: entry.rank, value: entry.value, nearby };
}

/** Score entries by ELO for one game key from pre-fetched stats. */
function scoreByElo(
  entries: [string, PlayerStatsRecord][],
  gameKey: GameKey,
  memberFilter?: Set<string>,
): { userId: string; value: number }[] {
  return entries.flatMap(([userId, record]) => {
    if (memberFilter && !memberFilter.has(userId)) return [];
    const gs = record.byGame[gameKey];
    return gs ? [{ userId, value: gs.elo }] : [];
  });
}

/** Score entries by wins for one game key from pre-fetched stats. */
function scoreByWins(
  entries: [string, PlayerStatsRecord][],
  gameKey: GameKey,
  memberFilter?: Set<string>,
): { userId: string; value: number }[] {
  return entries.flatMap(([userId, record]) => {
    if (memberFilter && !memberFilter.has(userId)) return [];
    const gs = record.byGame[gameKey];
    return gs ? [{ userId, value: gs.wins }] : [];
  });
}

/** Score entries by total wins across all games from pre-fetched stats. */
function scoreByTotalWins(
  entries: [string, PlayerStatsRecord][],
  memberFilter?: Set<string>,
): { userId: string; value: number }[] {
  return entries.flatMap(([userId, record]) => {
    if (memberFilter && !memberFilter.has(userId)) return [];
    return [{ userId, value: record.totals.wins }];
  });
}

/**
 * Returns a paginated snapshot of all leaderboards, optionally personalised
 * for a user and/or scoped to a subset of players.
 *
 * @param page - 1-based page number
 * @param userId - When provided, `userContext` is added showing the user's
 *   rank in each leaderboard regardless of the current page.
 * @param memberFilter - When provided, only players whose userId is in this
 *   set are included in any ranking. Used for community leaderboards.
 */
export async function getLeaderboardSnapshot(
  page: number,
  userId?: string,
  memberFilter?: Set<string>,
): Promise<LeaderboardSnapshot> {
  const statsEntries = await PlayerStatsRepo.getAll();

  const eloScoredByGame = GAME_KEYS.map((key) => scoreByElo(statsEntries, key, memberFilter));
  const winsScoredByGame = GAME_KEYS.map((key) => scoreByWins(statsEntries, key, memberFilter));
  const totalWinsScoredArr = scoreByTotalWins(statsEntries, memberFilter);

  const allUserIds = new Set<string>();
  for (const arr of eloScoredByGame) for (const { userId: uid } of arr) allUserIds.add(uid);
  for (const { userId: uid } of totalWinsScoredArr) allUserIds.add(uid);

  const displayMap = new Map<string, string>();
  if (allUserIds.size > 0) {
    const userIdArr = [...allUserIds];
    const userRecords = await UserRepo.getMany(userIdArr);
    for (let i = 0; i < userIdArr.length; i++) {
      displayMap.set(userIdArr[i], userRecords[i].display);
    }
  }

  const eloResults = eloScoredByGame.map((arr) => buildRanked(arr, displayMap));
  const winsResults = winsScoredByGame.map((arr) => buildRanked(arr, displayMap));
  const totalWins = buildRanked(totalWinsScoredArr, displayMap);

  const eloByGame: Partial<Record<GameKey, LeaderboardPage>> = {};
  const winsByGame: Partial<Record<GameKey, LeaderboardPage>> = {};
  const eloCtx: Partial<Record<GameKey, UserRankContext>> = {};
  const winsCtx: Partial<Record<GameKey, UserRankContext>> = {};

  for (let i = 0; i < GAME_KEYS.length; i++) {
    const key = GAME_KEYS[i];
    eloByGame[key] = toPage(eloResults[i], page);
    winsByGame[key] = toPage(winsResults[i], page);
    if (userId !== undefined) {
      eloCtx[key] = getUserContext(eloResults[i], userId);
      winsCtx[key] = getUserContext(winsResults[i], userId);
    }
  }

  const snapshot: LeaderboardSnapshot = {
    page,
    pageSize: PAGE_SIZE,
    eloByGame,
    winsByGame,
    totalWins: toPage(totalWins, page),
  };

  if (userId !== undefined) {
    snapshot.userContext = {
      eloByGame: eloCtx,
      winsByGame: winsCtx,
      totalWins: getUserContext(totalWins, userId),
    };
  }

  return snapshot;
}
