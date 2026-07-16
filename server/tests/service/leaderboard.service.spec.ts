import { describe, expect, it } from "vitest";
import { getLeaderboardSnapshot, PAGE_SIZE } from "../../src/services/leaderboard.service.ts";
import { recordGameOutcomes } from "../../src/services/playerStats.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { createCommunity, getCommunityMemberIds } from "../../src/services/community.service.ts";

// ─── Empty state ──────────────────────────────────────────────────────────────

describe("getLeaderboardSnapshot() — empty state", () => {
  it("returns the requested page number and PAGE_SIZE", async () => {
    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.page).toBe(1);
    expect(snapshot.pageSize).toBe(PAGE_SIZE);
  });

  it("returns empty entries and zero total when no players have stats", async () => {
    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.totalWins.entries).toHaveLength(0);
    expect(snapshot.totalWins.total).toBe(0);
  });

  it("omits userContext when no userId is passed", async () => {
    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.userContext).toBeUndefined();
  });
});

// ─── Ranking ──────────────────────────────────────────────────────────────────

describe("getLeaderboardSnapshot() — ranking", () => {
  it("ranks players by ELO descending", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    // user1 wins twice → higher ELO
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1);
    const nimElo = snapshot.eloByGame.nim!;
    expect(nimElo.entries[0].username).toBe("Yāo");
    expect(nimElo.entries[0].rank).toBe(1);
    expect(nimElo.entries[1].username).toBe("Sénior Dos");
    expect(nimElo.entries[1].rank).toBe(2);
  });

  it("ranks players by wins descending", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1);
    const nimWins = snapshot.winsByGame.nim!;
    expect(nimWins.entries[0].username).toBe("Yāo");
    expect(nimWins.entries[0].value).toBe(2);
    expect(nimWins.entries[1].username).toBe("Sénior Dos");
    expect(nimWins.entries[1].value).toBe(0);
  });

  it("ranks players by total wins across all game types", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user2.userId], "guess", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.totalWins.entries[0].username).toBe("Yāo");
    expect(snapshot.totalWins.entries[0].value).toBe(2);
  });

  it("excludes players who have never played a game type from that game's board", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    // Only nim games — no guess
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.eloByGame.guess!.entries).toHaveLength(0);
    expect(snapshot.winsByGame.guess!.entries).toHaveLength(0);
    expect(snapshot.eloByGame.nim!.entries).toHaveLength(2);
  });

  it("total reflects the full player count across all pages", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user3.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.eloByGame.nim!.total).toBe(3);
  });
});

// ─── Pagination ───────────────────────────────────────────────────────────────

describe("getLeaderboardSnapshot() — pagination", () => {
  it("page 1 returns up to PAGE_SIZE entries", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1);
    expect(snapshot.eloByGame.nim!.entries.length).toBeLessThanOrEqual(PAGE_SIZE);
  });

  it("page 2 is empty when there are fewer players than PAGE_SIZE, but total is still correct", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(2);
    expect(snapshot.page).toBe(2);
    expect(snapshot.eloByGame.nim!.entries).toHaveLength(0);
    expect(snapshot.eloByGame.nim!.total).toBe(2);
  });
});

// ─── User context ─────────────────────────────────────────────────────────────

describe("getLeaderboardSnapshot() — userContext", () => {
  it("includes userContext when a userId is provided", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1, user1.userId);
    expect(snapshot.userContext).toBeDefined();
  });

  it("userContext reflects the user's correct rank", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    // user2 wins both → rank 1 on wins board
    await recordGameOutcomes([user2.userId, user1.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user2.userId, user1.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1, user2.userId);
    expect(snapshot.userContext!.winsByGame.nim!.rank).toBe(1);
    expect(snapshot.userContext!.winsByGame.nim!.value).toBe(2);
  });

  it("userContext game entry is undefined for a game type the user never played", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    // Only nim — user1 has no guess stats
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    const snapshot = await getLeaderboardSnapshot(1, user1.userId);
    expect(snapshot.userContext!.eloByGame.guess).toBeUndefined();
    expect(snapshot.userContext!.winsByGame.guess).toBeUndefined();
  });

  it("userContext.totalWins is undefined for a user with no stats at all", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    // user3 has no stats
    const snapshot = await getLeaderboardSnapshot(1, user3.userId);
    expect(snapshot.userContext!.totalWins).toBeUndefined();
  });

  it("nearby includes up to NEARBY_WINDOW neighbours on each side", async () => {
    const user0 = (await getUserByUsername("user0"))!;
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;

    // Force distinct win counts: user0=3, user1=2, user2=1, user3=0
    await recordGameOutcomes([user0.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user0.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user0.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user2.userId, user3.userId], "nim", ["win", "loss"]);

    // user2 is rank 3 → neighbours are user0(1), user1(2), user3(4)
    const snapshot = await getLeaderboardSnapshot(1, user2.userId);
    const ctx = snapshot.userContext!.winsByGame.nim!;
    expect(ctx.rank).toBe(3);
    const nearbyUsernames = ctx.nearby.map((e) => e.username);
    expect(nearbyUsernames).toContain("The Knight Of Games");
    expect(nearbyUsernames).toContain("Yāo");
    expect(nearbyUsernames).toContain("Frau Drei");
  });
});

// ─── Member filter (community leaderboards) ───────────────────────────────────

describe("getLeaderboardSnapshot() — memberFilter", () => {
  it("only includes members in the filter set", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user3.userId, user2.userId], "nim", ["win", "loss"]);

    // Filter to only user1 and user3
    const memberFilter = new Set([user1.userId, user3.userId]);
    const snapshot = await getLeaderboardSnapshot(1, undefined, memberFilter);
    const usernames = snapshot.eloByGame.nim!.entries.map((e) => e.username);
    expect(usernames).toContain("Yāo");
    expect(usernames).toContain("Frau Drei");
    expect(usernames).not.toContain("Sénior Dos");
  });

  it("total reflects only the filtered player count", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user3.userId, user2.userId], "nim", ["win", "loss"]);

    const memberFilter = new Set([user1.userId, user2.userId]);
    const snapshot = await getLeaderboardSnapshot(1, undefined, memberFilter);
    expect(snapshot.eloByGame.nim!.total).toBe(2);
    expect(snapshot.totalWins.total).toBe(2);
  });

  it("returns empty entries when no filtered member has stats for a game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);

    // Neither user1 nor user2 has played guess
    const memberFilter = new Set([user1.userId, user2.userId]);
    const snapshot = await getLeaderboardSnapshot(1, undefined, memberFilter);
    expect(snapshot.eloByGame.guess!.entries).toHaveLength(0);
    expect(snapshot.winsByGame.guess!.entries).toHaveLength(0);
  });

  it("ranks are relative to the filtered set, not the global board", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    // Global order by wins: user1(2) > user2(1) > user3(0)
    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user2.userId, user3.userId], "nim", ["win", "loss"]);

    // Filter to only user2 and user3 — user2 should be rank 1 within this set
    const memberFilter = new Set([user2.userId, user3.userId]);
    const snapshot = await getLeaderboardSnapshot(1, undefined, memberFilter);
    expect(snapshot.winsByGame.nim!.entries[0].username).toBe("Sénior Dos");
    expect(snapshot.winsByGame.nim!.entries[0].rank).toBe(1);
  });

  it("userContext rank is relative to the filtered set", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    // Global: user1 rank 1, user2 rank 2, user3 rank 3
    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user1.userId, user3.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user2.userId, user3.userId], "nim", ["win", "loss"]);

    // Filter to user2 and user3 — user2 is rank 1 in this community
    const memberFilter = new Set([user2.userId, user3.userId]);
    const snapshot = await getLeaderboardSnapshot(1, user2.userId, memberFilter);
    expect(snapshot.userContext!.winsByGame.nim!.rank).toBe(1);
  });

  it("filters correctly when built from real community member IDs", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    await recordGameOutcomes([user1.userId, user2.userId], "nim", ["win", "loss"]);
    await recordGameOutcomes([user3.userId, user2.userId], "nim", ["win", "loss"]);

    // Create a community owned by user1 — only user1 is a member
    const community = await createCommunity(
      user1,
      { name: "Test Club", description: "desc" },
      new Date(),
    );
    const memberIds = await getCommunityMemberIds(community.communityId);
    const memberFilter = new Set(memberIds);

    const snapshot = await getLeaderboardSnapshot(1, undefined, memberFilter);
    expect(snapshot.eloByGame.nim!.total).toBe(1);
    expect(snapshot.eloByGame.nim!.entries[0].username).toBe("Yāo");
  });
});
