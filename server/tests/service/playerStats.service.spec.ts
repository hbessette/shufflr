import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPlayerStats, recordGameOutcomes } from "../../src/services/playerStats.service.ts";
import { STARTING_ELO } from "../../src/elo.ts";

describe("getPlayerStats()", () => {
  it("returns null for a user with no recorded stats", async () => {
    expect(await getPlayerStats("nonexistent-user")).toBeNull();
  });
});

describe("recordGameOutcomes()", () => {
  it("creates per-game stats on first outcome", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("user-a");

    expect(stats).not.toBeNull();
    expect(stats!.userId).toBe("user-a");
    expect(stats!.lastPlayedAt).toBeDefined();
    expect(stats!.byGame.nim).toMatchObject({ wins: 1, losses: 0, draws: 0, gamesPlayed: 1 });
  });

  it("starts ELO at 1000 for a new player", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("user-a");
    // Winner started at 1000 and should have gained ELO
    expect(stats!.byGame.nim!.elo).toBeGreaterThan(STARTING_ELO);
  });

  it("increments loss counters correctly", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["loss", "win"]);
    const stats = await getPlayerStats("user-a");

    expect(stats!.byGame.nim).toMatchObject({ wins: 0, losses: 1, draws: 0, gamesPlayed: 1 });
    expect(stats!.byGame.nim!.elo).toBeLessThan(STARTING_ELO);
  });

  it("increments draw counters correctly", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "guess", ["draw", "draw"]);
    const stats = await getPlayerStats("user-a");

    expect(stats!.byGame.guess).toMatchObject({ wins: 0, losses: 0, draws: 1, gamesPlayed: 1 });
    // Draw between equal players → ELO unchanged
    expect(stats!.byGame.guess!.elo).toBe(STARTING_ELO);
  });

  it("accumulates multiple outcomes per game type", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["loss", "win"]);
    await recordGameOutcomes(["user-a", "user-b"], "guess", ["win", "loss"]);
    const stats = await getPlayerStats("user-a");

    expect(stats!.byGame.nim).toMatchObject({ wins: 1, losses: 1, draws: 0, gamesPlayed: 2 });
    expect(stats!.byGame.guess).toMatchObject({ wins: 1, losses: 0, draws: 0, gamesPlayed: 1 });
  });

  it("keeps game-type stats independent of each other", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("user-a");

    // guess stats should not exist yet
    expect(stats!.byGame.guess).toBeUndefined();
  });

  it("tracks stats independently per user", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["win", "loss"]);

    const statsA = await getPlayerStats("user-a");
    const statsB = await getPlayerStats("user-b");

    expect(statsA!.byGame.nim!.wins).toBe(1);
    expect(statsA!.byGame.nim!.losses).toBe(0);
    expect(statsB!.byGame.nim!.wins).toBe(0);
    expect(statsB!.byGame.nim!.losses).toBe(1);
  });

  it("updates lastPlayedAt on each outcome", async () => {
    await recordGameOutcomes(["user-a", "user-b"], "nim", ["win", "loss"]);
    const first = (await getPlayerStats("user-a"))!.lastPlayedAt;

    await recordGameOutcomes(["user-a", "user-b"], "nim", ["loss", "win"]);
    const second = (await getPlayerStats("user-a"))!.lastPlayedAt;

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(new Date(second!).getTime()).toBeGreaterThanOrEqual(new Date(first!).getTime());
  });
});

describe("win streaks (per game)", () => {
  it("increments winStreak on consecutive wins", async () => {
    await recordGameOutcomes(["streak-a", "streak-b"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-a", "streak-b"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-a", "streak-b"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("streak-a");

    expect(stats!.byGame.nim!.winStreak).toBe(3);
    expect(stats!.byGame.nim!.longestWinStreak).toBe(3);
  });

  it("resets winStreak to 0 on a loss", async () => {
    await recordGameOutcomes(["streak-c", "streak-d"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-c", "streak-d"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-c", "streak-d"], "nim", ["loss", "win"]);
    const stats = await getPlayerStats("streak-c");

    expect(stats!.byGame.nim!.winStreak).toBe(0);
    expect(stats!.byGame.nim!.longestWinStreak).toBe(2);
  });

  it("resets winStreak to 0 on a draw", async () => {
    await recordGameOutcomes(["streak-e", "streak-f"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-e", "streak-f"], "guess", ["draw", "draw"]);
    const nimStats = await getPlayerStats("streak-e");

    // nim streak unaffected by guess result
    expect(nimStats!.byGame.nim!.winStreak).toBe(1);
    // guess streak reset by draw
    expect(nimStats!.byGame.guess!.winStreak).toBe(0);
  });

  it("preserves longestWinStreak after streak breaks", async () => {
    await recordGameOutcomes(["streak-g", "streak-h"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-g", "streak-h"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-g", "streak-h"], "nim", ["loss", "win"]);
    await recordGameOutcomes(["streak-g", "streak-h"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("streak-g");

    expect(stats!.byGame.nim!.winStreak).toBe(1);
    expect(stats!.byGame.nim!.longestWinStreak).toBe(2);
  });

  it("keeps per-game streaks independent of each other", async () => {
    await recordGameOutcomes(["streak-i", "streak-j"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-i", "streak-j"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["streak-i", "streak-j"], "guess", ["loss", "win"]);
    const stats = await getPlayerStats("streak-i");

    expect(stats!.byGame.nim!.winStreak).toBe(2);
    expect(stats!.byGame.guess!.winStreak).toBe(0);
  });
});

describe("totals", () => {
  it("initialises totals to zero on first game", async () => {
    await recordGameOutcomes(["totals-a", "totals-b"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("totals-a");

    expect(stats!.totals).toMatchObject({
      wins: 1,
      losses: 0,
      draws: 0,
      gamesPlayed: 1,
      winStreak: 1,
      longestWinStreak: 1,
    });
  });

  it("aggregates results across game types", async () => {
    await recordGameOutcomes(["totals-c", "totals-d"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["totals-c", "totals-d"], "guess", ["win", "loss"]);
    await recordGameOutcomes(["totals-c", "totals-d"], "nim", ["loss", "win"]);
    const stats = await getPlayerStats("totals-c");

    expect(stats!.totals).toMatchObject({
      wins: 2,
      losses: 1,
      draws: 0,
      gamesPlayed: 3,
    });
  });

  it("tracks cross-game win streak", async () => {
    await recordGameOutcomes(["totals-e", "totals-f"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["totals-e", "totals-f"], "guess", ["win", "loss"]);
    await recordGameOutcomes(["totals-e", "totals-f"], "nim", ["loss", "win"]);
    const stats = await getPlayerStats("totals-e");

    expect(stats!.totals.winStreak).toBe(0);
    expect(stats!.totals.longestWinStreak).toBe(2);
  });
});

describe("daily stats", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts multiple games on the same day", async () => {
    vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    await recordGameOutcomes(["daily-a", "daily-b"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["daily-a", "daily-b"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["daily-a", "daily-b"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("daily-a");

    expect(stats!.totals.gamesPlayedToday).toBe(3);
    expect(stats!.totals.daysInARowPlayed).toBe(1);
  });

  it("resets gamesPlayedToday and increments daysInARowPlayed on a new day", async () => {
    vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    await recordGameOutcomes(["daily-c", "daily-d"], "nim", ["win", "loss"]);
    await recordGameOutcomes(["daily-c", "daily-d"], "nim", ["win", "loss"]);

    vi.setSystemTime(new Date("2026-01-02T10:00:00Z"));
    await recordGameOutcomes(["daily-c", "daily-d"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("daily-c");

    expect(stats!.totals.gamesPlayedToday).toBe(1);
    expect(stats!.totals.daysInARowPlayed).toBe(2);
  });

  it("resets daysInARowPlayed when a day is skipped", async () => {
    vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    await recordGameOutcomes(["daily-e", "daily-f"], "nim", ["win", "loss"]);

    vi.setSystemTime(new Date("2026-01-03T10:00:00Z")); // skipped Jan 2
    await recordGameOutcomes(["daily-e", "daily-f"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("daily-e");

    expect(stats!.totals.gamesPlayedToday).toBe(1);
    expect(stats!.totals.daysInARowPlayed).toBe(1);
  });

  it("builds a multi-day streak across consecutive days", async () => {
    vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    await recordGameOutcomes(["daily-g", "daily-h"], "nim", ["win", "loss"]);

    vi.setSystemTime(new Date("2026-01-02T10:00:00Z"));
    await recordGameOutcomes(["daily-g", "daily-h"], "nim", ["win", "loss"]);

    vi.setSystemTime(new Date("2026-01-03T10:00:00Z"));
    await recordGameOutcomes(["daily-g", "daily-h"], "nim", ["win", "loss"]);
    const stats = await getPlayerStats("daily-g");

    expect(stats!.totals.daysInARowPlayed).toBe(3);
  });
});
