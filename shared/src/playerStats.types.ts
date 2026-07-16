import type { GameKey } from "./game.types.ts";

/**
 * A summary of a player's results in a single game type.
 * - `wins`: number of games won
 * - `losses`: number of games lost
 * - `draws`: number of games drawn (where applicable)
 * - `gamesPlayed`: total games of this type the player has participated in
 * - `elo`: the player's ELO rating for this specific game type (starts at 1000)
 * - `winStreak`: current consecutive-win streak for this game type
 * - `longestWinStreak`: highest win streak ever reached for this game type
 */
export interface GameStats {
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  elo: number;
  winStreak: number;
  longestWinStreak: number;
  timePlayed?: number;
}

/**
 * Aggregate stats across all game types for a single player.
 * - `wins` / `losses` / `draws` / `gamesPlayed`: totals across every game type
 * - `winStreak`: current consecutive-win streak across all game types
 * - `longestWinStreak`: highest cross-game win streak ever reached
 * - `gamesPlayedToday`: number of games played on the current calendar day (UTC)
 * - `daysInARowPlayed`: consecutive calendar days on which at least one game was played
 * - `maxGamesInOneDay`: highest number of games played in a single calendar day (UTC); optional for backward compatibility
 */
export interface TotalStats {
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  winStreak: number;
  longestWinStreak: number;
  gamesPlayedToday: number;
  daysInARowPlayed: number;
  maxGamesInOneDay?: number;
}

/**
 * One entry in the response for GET /api/stats/:username/games.
 * - `gameKey`: identifies the game type
 * - `stats`: the player's per-game stats for that type
 */
export interface PlayerGameEntry {
  gameKey: GameKey;
  stats: GameStats;
}

/**
 * One entry in an ELO history response.
 * - `date`: calendar date in "YYYY-MM-DD" (UTC)
 * - `elo`: the player's ELO at the end of that day
 */
export interface EloHistoryEntry {
  date: string;
  elo: number;
}

/**
 * A single row in a leaderboard response.
 * - `rank`: 1-based position in the leaderboard
 * - `username`: the player's username
 * - `value`: the metric being ranked (ELO rating or win count)
 */
export interface LeaderboardEntry {
  rank: number;
  username: string;
  value: number;
}

/**
 * A paginated slice of a single leaderboard.
 * - `entries`: the entries on the requested page
 * - `total`: the total number of players in this leaderboard (used to compute page count)
 */
export interface LeaderboardPage {
  entries: LeaderboardEntry[];
  total: number;
}

/**
 * A player's position in a single leaderboard, shown when they fall outside the current page.
 * - `rank`: 1-based position
 * - `value`: their metric value
 * - `nearby`: up to two entries above and two below
 */
export interface UserRankContext {
  rank: number;
  value: number;
  nearby: LeaderboardEntry[];
}

/**
 * A full snapshot of all leaderboards, pushed to clients via WebSocket.
 * - `page`: the 1-based page number returned
 * - `pageSize`: number of entries per page
 * - `eloByGame`: paginated ELO rankings for each game type
 * - `winsByGame`: paginated win rankings for each game type
 * - `totalWins`: paginated win rankings across all game types
 * - `userContext`: the requesting user's rank in each leaderboard (omitted on broadcasts)
 */
export interface LeaderboardSnapshot {
  page: number;
  pageSize: number;
  eloByGame: Partial<Record<GameKey, LeaderboardPage>>;
  winsByGame: Partial<Record<GameKey, LeaderboardPage>>;
  totalWins: LeaderboardPage;
  userContext?: {
    eloByGame: Partial<Record<GameKey, UserRankContext>>;
    winsByGame: Partial<Record<GameKey, UserRankContext>>;
    totalWins: UserRankContext | undefined;
  };
}
