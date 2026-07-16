import type { EloHistoryEntry, GameKey, GameStats, TotalStats } from "@shufflr/shared";
import type { PlayerStatsRecord } from "../models.ts";
import type { PlayerResult } from "../games/gameObserver.ts";
import { PlayerStatsRepo } from "../repository.ts";
import { STARTING_ELO, computeEloDeltas } from "../elo.ts";

/**
 * Returns the stored stats for a player, or null if none exist yet.
 *
 * @param userId - The player's user ID
 */
export async function getPlayerStats(userId: string): Promise<PlayerStatsRecord | null> {
  return PlayerStatsRepo.find(userId);
}

/**
 * Returns stored stats for a player, creating a blank record if none exist.
 *
 * @param userId - The player's user ID
 */
async function getOrCreatePlayerStats(userId: string): Promise<PlayerStatsRecord> {
  const existing = await PlayerStatsRepo.find(userId);
  if (existing) return existing;

  const fresh: PlayerStatsRecord = {
    userId,
    byGame: {},
    totals: {
      wins: 0,
      losses: 0,
      draws: 0,
      gamesPlayed: 0,
      winStreak: 0,
      longestWinStreak: 0,
      gamesPlayedToday: 0,
      daysInARowPlayed: 0,
      maxGamesInOneDay: 0,
    },
    createdAt: new Date().toISOString(),
  };
  await PlayerStatsRepo.set(userId, fresh);
  return fresh;
}

function freshGameStats(): GameStats {
  return {
    wins: 0,
    losses: 0,
    draws: 0,
    gamesPlayed: 0,
    elo: STARTING_ELO,
    winStreak: 0,
    longestWinStreak: 0,
  };
}

function applyOutcomeToStreak(stats: GameStats | TotalStats, outcome: PlayerResult): void {
  if (outcome === "win") {
    stats.winStreak += 1;
    if (stats.winStreak > stats.longestWinStreak) {
      stats.longestWinStreak = stats.winStreak;
    }
  } else {
    stats.winStreak = 0;
  }
}

/**
 * Records a completed game's outcomes for all players at once, updating
 * per-game stats (wins/losses/draws, ELO, streaks) and cross-game totals
 * (aggregate counts, streaks, daily play, and consecutive-days streak).
 *
 * ELO is computed using pairwise comparisons across all players and
 * normalized by (n − 1) so multiplayer swings stay consistent with 1v1.
 *
 * @param userIds - Ordered list of player user IDs (matches `outcomes` index)
 * @param gameKey - The type of game that was played
 * @param outcomes - Each player's result in the same order as `userIds`
 */
export async function recordGameOutcomes(
  userIds: string[],
  gameKey: GameKey,
  outcomes: PlayerResult[],
  at?: string,
): Promise<void> {
  const allStats: PlayerStatsRecord[] = await Promise.all(userIds.map(getOrCreatePlayerStats));

  const gameStatsList = allStats.map((s) => s.byGame[gameKey] ?? freshGameStats());

  const ratings: number[] = gameStatsList.map((gs) => Number(gs.elo));
  const gamesCounts: number[] = gameStatsList.map((gs) => Number(gs.gamesPlayed));
  const eloDeltas = computeEloDeltas(ratings, outcomes, gamesCounts);

  const now = at ?? new Date().toISOString();
  const todayDate = now.slice(0, 10); // "YYYY-MM-DD" UTC
  const yesterdayDate = (() => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  })();

  await Promise.all(
    allStats.map((stats, i) => {
      const gameStats = gameStatsList[i];
      stats.byGame[gameKey] = gameStats;
      const outcome = outcomes[i];
      const totals = stats.totals;

      // --- per-game stats ---
      gameStats.gamesPlayed += 1;
      gameStats.elo = Math.round(Number(gameStats.elo) + eloDeltas[i]);

      if (outcome === "win") gameStats.wins += 1;
      else if (outcome === "loss") gameStats.losses += 1;
      else gameStats.draws += 1;

      applyOutcomeToStreak(gameStats, outcome);

      // --- cross-game totals ---
      totals.gamesPlayed += 1;

      if (outcome === "win") totals.wins += 1;
      else if (outcome === "loss") totals.losses += 1;
      else totals.draws += 1;

      applyOutcomeToStreak(totals, outcome);

      // daily play and consecutive-days streak
      // `lastPlayedAt` still holds the previous session's timestamp here
      const prevDate = stats.lastPlayedAt?.slice(0, 10);
      if (prevDate === todayDate) {
        totals.gamesPlayedToday += 1;
      } else if (prevDate === yesterdayDate) {
        totals.gamesPlayedToday = 1;
        totals.daysInARowPlayed += 1;
      } else {
        // first game ever, or streak broken
        totals.gamesPlayedToday = 1;
        totals.daysInARowPlayed = 1;
      }
      const maxSoFar = totals.maxGamesInOneDay ?? 0;
      if (totals.gamesPlayedToday > maxSoFar) {
        totals.maxGamesInOneDay = totals.gamesPlayedToday;
      }

      // snapshot end-of-day ELO (last game of the day wins)
      const eloHistory: Partial<Record<GameKey, Record<string, number>>> = stats.eloHistory ?? {};
      stats.eloHistory = eloHistory;
      const gameEloByDate: Record<string, number> = eloHistory[gameKey] ?? {};
      eloHistory[gameKey] = gameEloByDate;
      gameEloByDate[todayDate] = gameStats.elo;

      stats.lastPlayedAt = now;

      return PlayerStatsRepo.set(stats.userId, stats);
    }),
  );
}

/**
 * Toggles the privacy flag on a player's stats record.
 * Returns the new value of the flag.
 *
 * @param userId - The player's user ID
 */
export async function toggleStatsPrivacy(userId: string): Promise<boolean> {
  const stats = await getOrCreatePlayerStats(userId);
  stats.statsPrivate = !stats.statsPrivate;
  await PlayerStatsRepo.set(userId, stats);
  return stats.statsPrivate;
}

/**
 * Adds seconds to a player's total time played for a specific game type.
 * Creates a stats record if one does not yet exist.
 *
 * @param userId - The player's user ID
 * @param gameKey - The game type
 * @param seconds - Non-negative number of seconds to add
 */
export async function addTimePlayed(
  userId: string,
  gameKey: GameKey,
  seconds: number,
): Promise<void> {
  const stats = await getOrCreatePlayerStats(userId);
  const gameStats = stats.byGame[gameKey] ?? freshGameStats();
  stats.byGame[gameKey] = gameStats;
  gameStats.timePlayed = (gameStats.timePlayed ?? 0) + seconds;
  await PlayerStatsRepo.set(userId, stats);
}

/**
 * Returns a player's ELO history for a specific game, sorted ascending by date.
 * Each entry represents the ELO at the end of that calendar day (UTC).
 *
 * @param userId - The player's user ID
 * @param gameKey - The game type to retrieve history for
 */
export async function getEloHistory(userId: string, gameKey: GameKey): Promise<EloHistoryEntry[]> {
  const record = await PlayerStatsRepo.find(userId);
  if (!record) return [];
  const byDate = record.eloHistory?.[gameKey] ?? {};
  return Object.entries(byDate)
    .map(([date, elo]) => ({ date, elo }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
