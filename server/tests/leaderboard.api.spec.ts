import { describe, expect, it } from "vitest";
import supertest from "supertest";
import { app } from "../src/app.ts";
import { recordGameOutcomes } from "../src/services/playerStats.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";
import { createCommunity, joinCommunity, acceptMember } from "../src/services/community.service.ts";
import type { LeaderboardSnapshot } from "@shufflr/shared";

const auth1 = { authUsername: "user1", authPassword: "pwd1111" };
const badAuth = { authUsername: "user1", authPassword: "wrong" };

// ─── GET /api/leaderboard ─────────────────────────────────────────────────────

describe("GET /api/leaderboard", () => {
  it("returns 200 with a valid snapshot shape on a fresh database", async () => {
    const res = await supertest(app).get("/api/leaderboard/");
    expect(res.status).toBe(200);
    const body = res.body as LeaderboardSnapshot;
    expect(body.page).toBe(1);
    expect(typeof body.pageSize).toBe("number");
    expect(typeof body.eloByGame).toBe("object");
    expect(typeof body.winsByGame).toBe("object");
    expect(typeof body.totalWins).toBe("object");
  });

  it("defaults to page 1 when no page param is given", async () => {
    const res = await supertest(app).get("/api/leaderboard/");
    expect(res.status).toBe(200);
    expect(res.body.page).toBe(1);
  });

  it("returns the requested page number", async () => {
    const res = await supertest(app).get("/api/leaderboard/?page=2");
    expect(res.status).toBe(200);
    expect(res.body.page).toBe(2);
  });

  it("returns 400 for page=0 (not a positive integer)", async () => {
    const res = await supertest(app).get("/api/leaderboard/?page=0");
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-numeric page", async () => {
    const res = await supertest(app).get("/api/leaderboard/?page=abc");
    expect(res.status).toBe(400);
  });

  it("omits userContext when no auth is provided", async () => {
    const res = await supertest(app).get("/api/leaderboard/");
    expect(res.status).toBe(200);
    expect(res.body.userContext).toBeUndefined();
  });

  it("includes userContext when valid auth is provided", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/leaderboard/").query(auth1);
    expect(res.status).toBe(200);
    expect(res.body.userContext).toBeDefined();
  });

  it("omits userContext when auth credentials are wrong", async () => {
    const res = await supertest(app).get("/api/leaderboard/").query(badAuth);
    expect(res.status).toBe(200);
    expect(res.body.userContext).toBeUndefined();
  });

  it("snapshot entries are ranked in descending ELO order after seeding stats", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    // user1 wins twice → higher ELO
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const res = await supertest(app).get("/api/leaderboard/");
    expect(res.status).toBe(200);
    const nimElo = (res.body as LeaderboardSnapshot).eloByGame.nim!;
    expect(nimElo.entries[0].username).toBe("Yāo");
    expect(nimElo.entries[1].username).toBe("Sénior Dos");
  });

  it("totalWins entries are ranked in descending order", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user2.userId], "guess", ["win", "loss"]);

    const res = await supertest(app).get("/api/leaderboard/");
    const body = res.body as LeaderboardSnapshot;
    expect(body.totalWins.entries[0].username).toBe("Yāo");
    expect(body.totalWins.entries[0].value).toBe(2);
  });
});

// ─── GET /api/leaderboard/community/:id ──────────────────────────────────────

describe("GET /api/leaderboard/community/:id", () => {
  it("returns 404 for an unknown community id", async () => {
    const res = await supertest(app).get("/api/leaderboard/community/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toStrictEqual({ error: "Community not found" });
  });

  it("returns 200 with a snapshot for a valid community", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const community = await createCommunity(
      user1,
      { name: "Test Club", description: "desc" },
      new Date(),
    );

    const res = await supertest(app).get(`/api/leaderboard/community/${community.communityId}`);
    expect(res.status).toBe(200);
    const body = res.body as LeaderboardSnapshot;
    expect(body.page).toBe(1);
    expect(typeof body.eloByGame).toBe("object");
  });

  it("snapshot only includes community members, not outsiders", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;

    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user2.userId, user3.userId], "nim", ["win", "loss"]);

    // Community owned by user1; user2 joins and is accepted; user3 is not a member
    const community = await createCommunity(
      user1,
      { name: "Members Only", description: "desc" },
      new Date(),
    );
    await joinCommunity(community.communityId, user2);
    await acceptMember(community.communityId, user1, "user2");

    const res = await supertest(app).get(`/api/leaderboard/community/${community.communityId}`);
    expect(res.status).toBe(200);
    const usernames = (res.body as LeaderboardSnapshot).eloByGame.nim!.entries.map(
      (e) => e.username,
    );
    expect(usernames).toContain("Yāo");
    expect(usernames).toContain("Sénior Dos");
    expect(usernames).not.toContain("Frau Drei");
  });

  it("returns 400 for an invalid page parameter", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const community = await createCommunity(
      user1,
      { name: "Another Club", description: "desc" },
      new Date(),
    );

    const res = await supertest(app).get(
      `/api/leaderboard/community/${community.communityId}?page=0`,
    );
    expect(res.status).toBe(400);
  });

  it("omits userContext when no auth is provided", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const community = await createCommunity(
      user1,
      { name: "No Auth Club", description: "desc" },
      new Date(),
    );

    const res = await supertest(app).get(`/api/leaderboard/community/${community.communityId}`);
    expect(res.status).toBe(200);
    expect(res.body.userContext).toBeUndefined();
  });

  it("includes userContext when valid auth is provided", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const community = await createCommunity(
      user1,
      { name: "Auth Club", description: "desc" },
      new Date(),
    );

    const res = await supertest(app)
      .get(`/api/leaderboard/community/${community.communityId}`)
      .query(auth1);
    expect(res.status).toBe(200);
    expect(res.body.userContext).toBeDefined();
  });

  it("omits userContext when auth credentials are wrong", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const community = await createCommunity(
      user1,
      { name: "Bad Auth Club", description: "desc" },
      new Date(),
    );

    const res = await supertest(app)
      .get(`/api/leaderboard/community/${community.communityId}`)
      .query(badAuth);
    expect(res.status).toBe(200);
    expect(res.body.userContext).toBeUndefined();
  });
});
