import type { AchievementEntry, TotalStats } from "@shufflr/shared";
import type { PlayerStatsRecord } from "../models.ts";
import { PlayerStatsRepo } from "../repository.ts";
import { STARTING_ELO } from "../elo.ts";

function maxEloFromRecord(record: PlayerStatsRecord): number {
  const elos = (Object.values(record.byGame) as { elo: number }[]).map((g) => g.elo);
  if (elos.length === 0) return STARTING_ELO;
  return Math.max(...elos);
}

/**
 * Returns the minimum ELO required to be in the top 1% of all players (by max ELO).
 * If there are fewer than 100 players, returns the highest ELO among all players
 * so that only the best player qualifies.
 */
export async function getTop1PercentEloThreshold(): Promise<number> {
  const keys = await PlayerStatsRepo.getAllKeys();
  if (keys.length === 0) return STARTING_ELO;

  const records = await Promise.all(keys.map((k) => PlayerStatsRepo.find(k)));
  const valid = records.filter((r): r is PlayerStatsRecord => r !== null && r !== undefined);
  const maxElos = valid.map(maxEloFromRecord).sort((a, b) => b - a);

  const top1Count = Math.max(1, Math.ceil(maxElos.length * 0.01));
  return maxElos[top1Count - 1] ?? STARTING_ELO;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  check: (ctx: AchievementContext) => boolean;
  progress?: (ctx: AchievementContext) => { current: number; target: number };
}

export interface AchievementContext {
  totals: TotalStats;
  maxElo: number;
  top1PercentElo: number;
}

const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: "first_shuffle",
    name: "First Shuffle",
    description: "Play your first match",
    check: (ctx) => ctx.totals.gamesPlayed >= 1,
    progress: (ctx) => ({ current: ctx.totals.gamesPlayed, target: 1 }),
  },
  {
    id: "table_regular",
    name: "Table Regular",
    description: "Play 25 matches",
    check: (ctx) => ctx.totals.gamesPlayed >= 25,
    progress: (ctx) => ({ current: ctx.totals.gamesPlayed, target: 25 }),
  },
  {
    id: "cardroom_fixture",
    name: "Cardroom Fixture",
    description: "Play 50 matches",
    check: (ctx) => ctx.totals.gamesPlayed >= 50,
    progress: (ctx) => ({ current: ctx.totals.gamesPlayed, target: 50 }),
  },
  {
    id: "shufflr_veteran",
    name: "Shufflr Veteran",
    description: "Play 100 matches",
    check: (ctx) => ctx.totals.gamesPlayed >= 100,
    progress: (ctx) => ({ current: ctx.totals.gamesPlayed, target: 100 }),
  },
  {
    id: "lucky_draw",
    name: "Lucky Draw",
    description: "Win your first match",
    check: (ctx) => ctx.totals.wins >= 1,
    progress: (ctx) => ({ current: ctx.totals.wins, target: 1 }),
  },
  {
    id: "on_a_roll",
    name: "On a Roll",
    description: "Win 3 matches in a row",
    check: (ctx) => ctx.totals.longestWinStreak >= 3,
    progress: (ctx) => ({ current: ctx.totals.longestWinStreak, target: 3 }),
  },
  {
    id: "hot_streak",
    name: "Hot Streak",
    description: "Win 10 matches in a row",
    check: (ctx) => ctx.totals.longestWinStreak >= 10,
    progress: (ctx) => ({ current: ctx.totals.longestWinStreak, target: 10 }),
  },
  {
    id: "untouchable",
    name: "Untouchable",
    description: "Win 25 matches in a row",
    check: (ctx) => ctx.totals.longestWinStreak >= 25,
    progress: (ctx) => ({ current: ctx.totals.longestWinStreak, target: 25 }),
  },
  {
    id: "climbing_the_ladder",
    name: "Climbing the Ladder",
    description: "Reach 1100 ELO",
    check: (ctx) => ctx.maxElo >= 1100,
    progress: (ctx) => ({ current: ctx.maxElo, target: 1100 }),
  },
  {
    id: "high_roller",
    name: "High Roller",
    description: "Reach 1250 ELO",
    check: (ctx) => ctx.maxElo >= 1250,
    progress: (ctx) => ({ current: ctx.maxElo, target: 1250 }),
  },
  {
    id: "card_shark",
    name: "Card Shark",
    description: "Reach 1500 ELO",
    check: (ctx) => ctx.maxElo >= 1500,
    progress: (ctx) => ({ current: ctx.maxElo, target: 1500 }),
  },
  {
    id: "grandmaster_of_the_table",
    name: "Grandmaster of the Table",
    description: "Reach the Top 1%",
    check: (ctx) => ctx.totals.gamesPlayed >= 1 && ctx.maxElo >= ctx.top1PercentElo,
  },
  {
    id: "daily_dealer",
    name: "Daily Dealer",
    description: "Play 3 consecutive days",
    check: (ctx) => ctx.totals.daysInARowPlayed >= 3,
    progress: (ctx) => ({ current: ctx.totals.daysInARowPlayed, target: 3 }),
  },
  {
    id: "marathon_session",
    name: "Marathon Session",
    description: "Play 10 matches in a single day",
    check: (ctx) => {
      const maxInDay = ctx.totals.maxGamesInOneDay ?? 0;
      return maxInDay >= 10 || ctx.totals.gamesPlayedToday >= 10;
    },
    progress: (ctx) => ({
      current: Math.max(ctx.totals.maxGamesInOneDay ?? 0, ctx.totals.gamesPlayedToday),
      target: 10,
    }),
  },
];

/**
 * Returns achievement entries for a player.
 */
export async function getAchievementsForUser(userId: string): Promise<AchievementEntry[]> {
  const [statsRecord, top1PercentElo] = await Promise.all([
    PlayerStatsRepo.find(userId),
    getTop1PercentEloThreshold(),
  ]);

  const ctx: AchievementContext = {
    totals: statsRecord?.totals ?? {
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
    maxElo: statsRecord ? maxEloFromRecord(statsRecord) : STARTING_ELO,
    top1PercentElo,
  };

  return ACHIEVEMENT_DEFINITIONS.map((def): AchievementEntry => {
    const unlocked = def.check(ctx);
    const progressInfo = def.progress?.(ctx);
    return {
      id: def.id,
      name: def.name,
      description: def.description,
      unlocked,
      ...(progressInfo && { progress: progressInfo.current, target: progressInfo.target }),
    };
  });
}
