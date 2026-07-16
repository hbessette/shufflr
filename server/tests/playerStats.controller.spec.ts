import { afterEach, describe, expect, it, vi } from "vitest";
import supertest from "supertest";
import { app } from "../src/app.ts";
import { recordGameOutcomes, toggleStatsPrivacy } from "../src/services/playerStats.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";

const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };
const badAuth = { username: "user1", password: "wrong" };

async function seedUser1Stats() {
  const user1 = (await getUserByUsername("user1"))!;
  const user2 = (await getUserByUsername("user2"))!;
  await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
  await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
  await recordGameOutcomes([user1.userId, user2.userId], "nim", ["loss", "win"]);
  await recordGameOutcomes([user1.userId, user2.userId], "guess", ["draw", "draw"]);
}

async function makeUser1StatsPrivate() {
  const user1 = (await getUserByUsername("user1"))!;
  const isPrivate = await toggleStatsPrivacy(user1.userId);
  // toggleStatsPrivacy flips the flag; call again if it ended up false
  if (!isPrivate) await toggleStatsPrivacy(user1.userId);
}

afterEach(async () => {
  vi.resetAllMocks();
  // Ensure user1's stats are public after every test that may have set them private
  const user1 = (await getUserByUsername("user1"))!;
  const { getPlayerStats } = await import("../src/services/playerStats.service.ts");
  const record = await getPlayerStats(user1.userId);
  if (record?.statsPrivate) await toggleStatsPrivacy(user1.userId);
});

// ─── GET /api/stats/:username/achievements — privacy ─────────────────────────

describe("GET /api/stats/:username/achievements — privacy", () => {
  it("returns 403 when stats are private and no auth is provided", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app).get("/api/stats/user1/achievements");
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "These stats are private" });
  });

  it("returns 403 when stats are private and wrong credentials are supplied", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1/achievements")
      .query({ authUsername: badAuth.username, authPassword: badAuth.password });
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "These stats are private" });
  });

  it("returns 200 when stats are private but owner supplies correct credentials", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1/achievements")
      .query({ authUsername: auth1.username, authPassword: auth1.password });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ─── GET /api/stats/:username — privacy ──────────────────────────────────────

describe("GET /api/stats/:username — privacy", () => {
  it("returns 403 when stats are private and no auth is provided", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "These stats are private" });
  });

  it("returns 403 when wrong credentials are supplied", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1")
      .query({ authUsername: badAuth.username, authPassword: badAuth.password });
    expect(res.status).toBe(403);
  });

  it("returns 200 with aggregate totals when owner supplies correct credentials", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1")
      .query({ authUsername: auth1.username, authPassword: auth1.password });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ wins: 2, losses: 1, draws: 1, gamesPlayed: 4 });
  });
});

// ─── GET /api/stats/:username/games — privacy ────────────────────────────────

describe("GET /api/stats/:username/games — privacy", () => {
  it("returns 403 when stats are private and no auth is provided", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app).get("/api/stats/user1/games");
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "These stats are private" });
  });

  it("returns 200 with game list when owner provides valid credentials", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1/games")
      .query({ authUsername: auth1.username, authPassword: auth1.password });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);
  });
});

// ─── GET /api/stats/:username/:gameKey — privacy ──────────────────────────────

describe("GET /api/stats/:username/:gameKey — privacy", () => {
  it("returns 403 when stats are private and no auth is provided", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app).get("/api/stats/user1/nim");
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "These stats are private" });
  });

  it("returns 200 with game stats when owner provides valid credentials", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1/nim")
      .query({ authUsername: auth1.username, authPassword: auth1.password });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ wins: 2, losses: 1, gamesPlayed: 3 });
  });
});

// ─── GET /api/stats/:username/:gameKey/elo-history ───────────────────────────

describe("GET /api/stats/:username/:gameKey/elo-history", () => {
  it("returns 400 for an unknown game key", async () => {
    const res = await supertest(app).get("/api/stats/user1/chess/elo-history");
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({ error: "Unknown game type" });
  });

  it("returns 404 for a nonexistent user", async () => {
    const res = await supertest(app).get("/api/stats/nobody/nim/elo-history");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "User not found" });
  });

  it("returns an empty array for a user with no stats", async () => {
    const res = await supertest(app).get("/api/stats/user1/nim/elo-history");
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual([]);
  });

  it("returns empty array when user has stats but never played that game", async () => {
    await seedUser1Stats(); // seeds nim + guess for user1, nothing for president
    const res = await supertest(app).get("/api/stats/user1/president/elo-history");
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual([]);
  });

  it("returns elo history entries after games are played", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    vi.useRealTimers();

    const res = await supertest(app).get("/api/stats/user1/nim/elo-history");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ date: "2026-06-01", elo: expect.any(Number) });
  });

  it("returns entries sorted ascending by date", async () => {
    vi.useFakeTimers();
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const ids = [user1.userId, user2.userId];

    vi.setSystemTime(new Date("2026-06-03T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    vi.setSystemTime(new Date("2026-06-02T12:00:00Z"));
    await recordGameOutcomes(ids, "nim", ["win", "loss"]);
    vi.useRealTimers();

    const res = await supertest(app).get("/api/stats/user1/nim/elo-history");
    expect(res.status).toBe(200);
    const dates = (res.body as { date: string }[]).map((e) => e.date);
    expect(dates).toStrictEqual(["2026-06-01", "2026-06-02", "2026-06-03"]);
  });

  it("returns 403 when stats are private and no auth is supplied", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app).get("/api/stats/user1/nim/elo-history");
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "These stats are private" });
  });

  it("returns 200 when stats are private but owner provides valid credentials", async () => {
    await seedUser1Stats();
    await makeUser1StatsPrivate();

    const res = await supertest(app)
      .get("/api/stats/user1/nim/elo-history")
      .query({ authUsername: auth1.username, authPassword: auth1.password });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ─── POST /api/stats/:username/privacy ───────────────────────────────────────

describe("POST /api/stats/:username/privacy", () => {
  it("returns 400 for a malformed request body", async () => {
    const res = await supertest(app).post("/api/stats/user1/privacy").send({ garbage: true });
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({ error: "Poorly-formed request" });
  });

  it("returns 400 when the body is empty", async () => {
    const res = await supertest(app).post("/api/stats/user1/privacy").send({});
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({ error: "Poorly-formed request" });
  });

  it("returns 403 when the auth username does not match the route username", async () => {
    const res = await supertest(app).post("/api/stats/user1/privacy").send({ auth: auth2 });
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "Cannot change another player's privacy settings" });
  });

  it("returns 403 when credentials are invalid", async () => {
    const res = await supertest(app).post("/api/stats/user1/privacy").send({ auth: badAuth });
    expect(res.status).toBe(403);
    expect(res.body).toStrictEqual({ error: "Invalid credentials" });
  });

  it("returns { statsPrivate: true } on the first toggle", async () => {
    const res = await supertest(app).post("/api/stats/user1/privacy").send({ auth: auth1 });
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ statsPrivate: true });
  });

  it("toggles back to public on a second call", async () => {
    await supertest(app).post("/api/stats/user1/privacy").send({ auth: auth1 });
    const res = await supertest(app).post("/api/stats/user1/privacy").send({ auth: auth1 });
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ statsPrivate: false });
  });

  it("making stats private causes subsequent public GET to return 403", async () => {
    await seedUser1Stats();
    await supertest(app).post("/api/stats/user1/privacy").send({ auth: auth1 });

    const res = await supertest(app).get("/api/stats/user1");
    expect(res.status).toBe(403);
  });
});

// ─── POST /api/stats/:username/:gameKey/time-played ──────────────────────────

describe("POST /api/stats/:username/:gameKey/time-played", () => {
  it("returns 400 for an unknown game key", async () => {
    const res = await supertest(app)
      .post("/api/stats/user1/chess/time-played")
      .send({ seconds: 60 });
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({ error: "Unknown game type" });
  });

  it("returns 404 for a nonexistent user", async () => {
    const res = await supertest(app)
      .post("/api/stats/nobody/nim/time-played")
      .send({ seconds: 60 });
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "User not found" });
  });

  it("returns 400 when seconds is missing from the body", async () => {
    const res = await supertest(app).post("/api/stats/user1/nim/time-played").send({});
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({
      error: "Body must include a non-negative number field 'seconds'",
    });
  });

  it("returns 400 when seconds is a string", async () => {
    const res = await supertest(app)
      .post("/api/stats/user1/nim/time-played")
      .send({ seconds: "sixty" });
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({
      error: "Body must include a non-negative number field 'seconds'",
    });
  });

  it("returns 400 when seconds is negative", async () => {
    const res = await supertest(app).post("/api/stats/user1/nim/time-played").send({ seconds: -5 });
    expect(res.status).toBe(400);
    expect(res.body).toStrictEqual({
      error: "Body must include a non-negative number field 'seconds'",
    });
  });

  it("returns 204 for a valid request with zero seconds", async () => {
    const res = await supertest(app).post("/api/stats/user1/nim/time-played").send({ seconds: 0 });
    expect(res.status).toBe(204);
  });

  it("returns 204 and accumulates timePlayed in per-game stats", async () => {
    const res = await supertest(app)
      .post("/api/stats/user1/nim/time-played")
      .send({ seconds: 120 });
    expect(res.status).toBe(204);

    // Verify the time was stored by reading back the game stats
    // (requires at least one game played to avoid 404)
    await seedUser1Stats();
    const statsRes = await supertest(app).get("/api/stats/user1/nim");
    expect(statsRes.status).toBe(200);
    expect(typeof statsRes.body.timePlayed).toBe("number");
    expect(statsRes.body.timePlayed).toBeGreaterThanOrEqual(120);
  });

  it("accumulates time across multiple calls", async () => {
    await supertest(app).post("/api/stats/user1/nim/time-played").send({ seconds: 100 });
    await supertest(app).post("/api/stats/user1/nim/time-played").send({ seconds: 50 });

    await seedUser1Stats();
    const statsRes = await supertest(app).get("/api/stats/user1/nim");
    expect(statsRes.body.timePlayed).toBeGreaterThanOrEqual(150);
  });
});
