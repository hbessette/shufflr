import type { AchievementEntry } from "@shufflr/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import supertest from "supertest";
import { app } from "../src/app.ts";
import { recordGameOutcomes } from "../src/services/playerStats.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";
import { STARTING_ELO } from "../src/elo.ts";

// Seed stats for user1 (nim: 2 wins 1 loss, guess: 1 draw) before each test
// that requires real data. We call recordGameOutcomes directly so we don't rely
// on the game API.
async function seedUser1Stats() {
  const user1 = (await getUserByUsername("user1"))!;
  const user2 = (await getUserByUsername("user2"))!;
  const ids = [user1.userId, user2.userId];

  await recordGameOutcomes(ids, "nim", ["win", "loss"]);
  await recordGameOutcomes(ids, "nim", ["win", "loss"]);
  await recordGameOutcomes(ids, "nim", ["loss", "win"]);
  await recordGameOutcomes(ids, "guess", ["draw", "draw"]);
}

// ─── GET /api/stats/:username/achievements ─────────────────────────────────────

describe("GET /api/stats/:username/achievements", () => {
  it("returns 404 for a nonexistent user", async () => {
    const res = await supertest(app).get("/api/stats/nobody/achievements");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "User not found" });
  });

  it("returns an array of achievements for a valid user with no stats", async () => {
    const res = await supertest(app).get("/api/stats/user1/achievements");
    expect(res.status).toBe(200);
    const body = res.body as AchievementEntry[];
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThanOrEqual(14);
    const firstShuffle = body.find((a) => a.id === "first_shuffle");
    expect(firstShuffle).toBeDefined();
    expect(firstShuffle!.name).toBe("First Shuffle");
    expect(firstShuffle!.unlocked).toBe(false);
  });

  it("returns unlocked achievements after player has played", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/achievements");
    expect(res.status).toBe(200);
    const body = res.body as AchievementEntry[];
    const firstShuffle = body.find((a) => a.id === "first_shuffle");
    expect(firstShuffle!.unlocked).toBe(true);
    const luckyDraw = body.find((a) => a.id === "lucky_draw");
    expect(luckyDraw!.unlocked).toBe(true);
  });
});

// ─── GET /api/stats/:username ─────────────────────────────────────────────────

describe("GET /api/stats/:username", () => {
  it("returns 404 for a nonexistent user", async () => {
    const res = await supertest(app).get("/api/stats/nobody");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "User not found" });
  });

  it("returns 404 for a user with no recorded stats", async () => {
    const res = await supertest(app).get("/api/stats/user1");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "No stats found for this player" });
  });

  it("returns aggregate totals for a player with stats", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      wins: 2,
      losses: 1,
      draws: 1,
      gamesPlayed: 4,
    });
  });

  it("returns the current cross-game winStreak", async () => {
    // seedUser1Stats ends with a draw (guess), which resets the streak
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1");

    expect(res.status).toBe(200);
    expect(res.body.winStreak).toBe(0);
  });

  it("returns the correct longestWinStreak in totals", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    // 3 wins → longestWinStreak = 3
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    // loss → streak resets but best stays at 3
    await recordGameOutcomes(ids, "nim", ["loss", "win"]);

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.body.winStreak).toBe(0);
    expect(res.body.longestWinStreak).toBe(3);
  });
});

// ─── GET /api/stats/:username — daily stats ───────────────────────────────────

describe("GET /api/stats/:username — daily stats", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("returns gamesPlayedToday = 1 after a single game today", async () => {
    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.status).toBe(200);
    expect(res.body.gamesPlayedToday).toBe(1);
    expect(res.body.daysInARowPlayed).toBe(1);
  });

  it("accumulates gamesPlayedToday for multiple games on the same day", async () => {
    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.body.gamesPlayedToday).toBe(3);
  });

  it("resets gamesPlayedToday and increments daysInARowPlayed on the next day", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    vi.setSystemTime(new Date("2026-06-02T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.body.gamesPlayedToday).toBe(1);
    expect(res.body.daysInARowPlayed).toBe(2);
  });

  it("resets daysInARowPlayed when a day is skipped", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    vi.setSystemTime(new Date("2026-06-03T12:00:00Z")); // skipped June 2
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.body.gamesPlayedToday).toBe(1);
    expect(res.body.daysInARowPlayed).toBe(1);
  });
});

// ─── GET /api/stats/:username/games ──────────────────────────────────────────

describe("GET /api/stats/:username/games", () => {
  it("returns 404 for a nonexistent user", async () => {
    const res = await supertest(app).get("/api/stats/nobody/games");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "User not found" });
  });

  it("returns 404 for a user with no recorded stats", async () => {
    const res = await supertest(app).get("/api/stats/user1/games");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "No stats found for this player" });
  });

  it("returns one entry per game type played", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/games");

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);

    const keys = (res.body as { gameKey: string }[]).map((e) => e.gameKey).sort();
    expect(keys).toStrictEqual(["guess", "nim"]);
  });

  it("each entry contains per-game stats", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/games");
    const nimEntry = (res.body as { gameKey: string; stats: unknown }[]).find(
      (e) => e.gameKey === "nim",
    );

    expect(nimEntry).toBeDefined();
    expect(nimEntry!.stats).toMatchObject({
      wins: 2,
      losses: 1,
      draws: 0,
      gamesPlayed: 3,
    });
  });

  it("does not list game types the player has never played", async () => {
    // only seed nim for user3 so guess should be absent
    const user3 = (await getUserByUsername("user3"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user3.userId, user2.userId], "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user3/games");
    expect(res.status).toBe(200);
    const keys = (res.body as { gameKey: string }[]).map((e) => e.gameKey);
    expect(keys).not.toContain("guess");
  });
});

// ─── GET /api/stats/:username/:gameKey ────────────────────────────────────────

describe("GET /api/stats/:username/:gameKey", () => {
  it("returns 400 for an unknown game type", async () => {
    const res = await supertest(app).get("/api/stats/user1/chess");
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({ error: "Unknown game type" });
  });

  it("returns 404 for a nonexistent user", async () => {
    const res = await supertest(app).get("/api/stats/nobody/nim");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "User not found" });
  });

  it("returns 404 when the player has no stats for that game type", async () => {
    // user1 has no stats at all yet
    const res = await supertest(app).get("/api/stats/user1/nim");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "No stats found for this player" });
  });

  it("returns 404 when the player has stats but not for that game type", async () => {
    await seedUser1Stats(); // seeds nim + guess for user1
    // user0 has no stats
    const res = await supertest(app).get("/api/stats/user0/nim");
    expect(res.status).toBe(404);
  });

  it("returns per-game stats for a valid user and game type", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/nim");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      wins: 2,
      losses: 1,
      draws: 0,
      gamesPlayed: 3,
    });
  });

  it("starts ELO at 1000 and adjusts after wins", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/nim");

    expect(res.status).toBe(200);
    expect(typeof res.body.elo).toBe("number");
    // user1 won 2 and lost 1, so ELO should be above the starting value
    expect(res.body.elo).toBeGreaterThan(STARTING_ELO);
  });

  it("returns draw stats correctly", async () => {
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/guess");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ wins: 0, losses: 0, draws: 1, gamesPlayed: 1 });
    expect(res.body.elo).toBe(STARTING_ELO);
  });

  it("returns the current winStreak for a game type", async () => {
    // seedUser1Stats: nim sequence is win, win, loss → winStreak = 0
    await seedUser1Stats();
    const res = await supertest(app).get("/api/stats/user1/nim");

    expect(res.status).toBe(200);
    expect(res.body.winStreak).toBe(0);
  });

  it("returns an active winStreak after consecutive wins", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user1/nim");
    expect(res.body.winStreak).toBe(3);
  });

  it("returns the correct longestWinStreak for a game type", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    await recordGameOutcomes(ids, "nim", ["loss", "win"]); // breaks streak
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/stats/user1/nim");
    expect(res.body.winStreak).toBe(1);
    expect(res.body.longestWinStreak).toBe(2);
  });
});
