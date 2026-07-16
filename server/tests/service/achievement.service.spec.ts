import type { AchievementEntry } from "@shufflr/shared";
import { describe, expect, it, vi } from "vitest";
import {
  getAchievementsForUser,
  getTop1PercentEloThreshold,
} from "../../src/services/achievement.service.ts";
import { recordGameOutcomes } from "../../src/services/playerStats.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { STARTING_ELO } from "../../src/elo.ts";
import { PlayerStatsRepo } from "../../src/repository.ts";

function findAchievement(achievements: AchievementEntry[], id: string): AchievementEntry {
  const a = achievements.find((x) => x.id === id);
  if (!a) throw new Error(`Achievement ${id} not found`);
  return a;
}

describe("getAchievementsForUser()", () => {
  it("returns all achievements as locked for a user with no stats", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const achievements = await getAchievementsForUser(user1.userId);

    expect(achievements.length).toBeGreaterThanOrEqual(14);
    expect(achievements.every((a) => !a.unlocked)).toBe(true);
    expect(findAchievement(achievements, "first_shuffle").unlocked).toBe(false);
    expect(findAchievement(achievements, "first_shuffle").progress).toBe(0);
    expect(findAchievement(achievements, "first_shuffle").target).toBe(1);
  });

  it("unlocks First Shuffle after one game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const achievements = await getAchievementsForUser(user1.userId);
    expect(findAchievement(achievements, "first_shuffle").unlocked).toBe(true);
    expect(findAchievement(achievements, "lucky_draw").unlocked).toBe(true);
  });

  it("unlocks Table Regular at 25 games", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    for (let i = 0; i < 25; i++) {
      await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    }

    const achievements = await getAchievementsForUser(user1.userId);
    expect(findAchievement(achievements, "table_regular").unlocked).toBe(true);
    expect(findAchievement(achievements, "first_shuffle").unlocked).toBe(true);
  });

  it("unlocks On a Roll when longestWinStreak >= 3", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const achievements = await getAchievementsForUser(user1.userId);
    expect(findAchievement(achievements, "on_a_roll").unlocked).toBe(true);
  });

  it("unlocks Hot Streak when longestWinStreak >= 10", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    for (let i = 0; i < 10; i++) {
      await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    }

    const achievements = await getAchievementsForUser(user1.userId);
    expect(findAchievement(achievements, "hot_streak").unlocked).toBe(true);
    expect(findAchievement(achievements, "on_a_roll").unlocked).toBe(true);
  });

  it("unlocks Daily Dealer when daysInARowPlayed >= 3", async () => {
    vi.useFakeTimers();
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    vi.setSystemTime(new Date("2026-06-02T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    vi.setSystemTime(new Date("2026-06-03T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const achievements = await getAchievementsForUser(user1.userId);
    vi.useRealTimers();
    expect(findAchievement(achievements, "daily_dealer").unlocked).toBe(true);
  });

  it("unlocks Marathon Session via gamesPlayedToday even when maxGamesInOneDay is 0", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-01T12:00:00Z"));
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    for (let i = 0; i < 10; i++) {
      await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    }

    const achievements = await getAchievementsForUser(user1.userId);
    vi.useRealTimers();
    const marathon = achievements.find((a) => a.id === "marathon_session")!;
    expect(marathon.unlocked).toBe(true);
    expect(marathon.progress).toBeGreaterThanOrEqual(10);
    expect(marathon.target).toBe(10);
  });

  it("unlocks Marathon Session when 10 games played in one day", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    for (let i = 0; i < 10; i++) {
      await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    }

    const achievements = await getAchievementsForUser(user1.userId);
    vi.useRealTimers();
    expect(findAchievement(achievements, "marathon_session").unlocked).toBe(true);
  });

  it("unlocks ELO milestones when max ELO reaches threshold", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    // Many wins to push ELO well above 1100
    for (let i = 0; i < 30; i++) {
      await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    }

    const achievements = await getAchievementsForUser(user1.userId);
    const climbing = findAchievement(achievements, "climbing_the_ladder");
    expect(climbing.unlocked).toBe(true);
    expect(climbing.progress).toBeGreaterThanOrEqual(1100);
  });

  it("returns correct progress for locked achievements", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const achievements = await getAchievementsForUser(user1.userId);
    const tableRegular = findAchievement(achievements, "table_regular");
    expect(tableRegular.unlocked).toBe(false);
    expect(tableRegular.progress).toBe(2);
    expect(tableRegular.target).toBe(25);
  });

  it("uses STARTING_ELO when a player stats record has an empty byGame (maxEloFromRecord fallback)", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    // Write a PlayerStatsRecord with empty byGame so maxEloFromRecord hits elos.length === 0
    await PlayerStatsRepo.set(user1.userId, {
      userId: user1.userId,
      byGame: {},
      totals: {
        wins: 0,
        losses: 0,
        draws: 0,
        gamesPlayed: 1,
        winStreak: 0,
        longestWinStreak: 0,
        gamesPlayedToday: 0,
        daysInARowPlayed: 0,
        maxGamesInOneDay: 0,
      },
      createdAt: new Date().toISOString(),
    });

    const achievements = await getAchievementsForUser(user1.userId);
    const climbing = findAchievement(achievements, "climbing_the_ladder");
    expect(climbing.progress).toBe(STARTING_ELO);
  });

  it("handles maxGamesInOneDay being undefined (nullish coalescing fallback)", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    // Create a record where maxGamesInOneDay is explicitly undefined
    await PlayerStatsRepo.set(user1.userId, {
      userId: user1.userId,
      byGame: {},
      totals: {
        wins: 0,
        losses: 0,
        draws: 0,
        gamesPlayed: 1,
        winStreak: 0,
        longestWinStreak: 0,
        gamesPlayedToday: 5,
        daysInARowPlayed: 0,
        maxGamesInOneDay: undefined,
      } as unknown as NonNullable<Awaited<ReturnType<typeof PlayerStatsRepo.get>>>["totals"],
      createdAt: new Date().toISOString(),
    });

    const achievements = await getAchievementsForUser(user1.userId);
    const marathon = findAchievement(achievements, "marathon_session");
    expect(marathon.unlocked).toBe(false);
    expect(marathon.progress).toBe(5);
  });
});

describe("getTop1PercentEloThreshold()", () => {
  it("returns STARTING_ELO when no players have stats", async () => {
    const threshold = await getTop1PercentEloThreshold();
    expect(threshold).toBe(STARTING_ELO);
  });

  it("returns highest ELO when only one player has stats", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const threshold = await getTop1PercentEloThreshold();
    expect(threshold).toBeGreaterThanOrEqual(STARTING_ELO);
  });

  it("uses STARTING_ELO as maxElo for records with empty byGame in threshold calculation", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    await PlayerStatsRepo.set(user1.userId, {
      userId: user1.userId,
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
    });

    const threshold = await getTop1PercentEloThreshold();
    expect(threshold).toBe(STARTING_ELO);
  });
});
