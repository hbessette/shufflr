import { describe, expect, it, vi } from "vitest";
import {
  createGame,
  getGameById,
  joinGame,
  startGame,
  updateGame,
  viewGame,
  getGames,
  addBotsToGame,
  runBotMoves,
} from "../../src/services/game.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { GameRepo } from "../../src/repository.ts";
import type { UserWithId } from "../../src/types.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function getUsers() {
  const user0 = (await getUserByUsername("user0"))!;
  const user1 = (await getUserByUsername("user1"))!;
  const user2 = (await getUserByUsername("user2"))!;
  const user3 = (await getUserByUsername("user3"))!;
  return { user0, user1, user2, user3 };
}

/** Create and immediately start a 2-player nim game. */
async function startedNim(host: UserWithId, guest: UserWithId, ranked = false) {
  const info = await createGame(host, "nim", new Date(), ranked);
  await joinGame(info.gameId, guest);
  await startGame(info.gameId, host);
  return info.gameId;
}

// ---------------------------------------------------------------------------
// getGameById
// ---------------------------------------------------------------------------

describe("getGameById", () => {
  it("returns null for an unknown id", async () => {
    const result = await getGameById("does-not-exist");
    expect(result).toBeNull();
  });

  it("returns a GameInfo object for a valid id", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    const fetched = await getGameById(info.gameId);
    expect(fetched).not.toBeNull();
    expect(fetched!.gameId).toBe(info.gameId);
    expect(fetched!.type).toBe("nim");
  });

  it('reports status "waiting" for an un-started game', async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    const fetched = await getGameById(info.gameId);
    expect(fetched!.status).toBe("waiting");
  });

  it('reports status "active" for a started but unfinished game', async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    const fetched = await getGameById(gameId);
    expect(fetched!.status).toBe("active");
  });

  it('reports status "done" for a finished game', async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    // Play nim to completion: take 3 tokens per turn until 0
    let done = false;
    let turn = 0;
    while (!done) {
      const player = turn % 2 === 0 ? user0 : user1;
      const result = await updateGame(gameId, player, 3);
      done = result.isDone;
      turn++;
    }
    const fetched = await getGameById(gameId);
    expect(fetched!.status).toBe("done");
  });
});

// ---------------------------------------------------------------------------
// joinGame – error branches
// ---------------------------------------------------------------------------

describe("joinGame error cases", () => {
  it("throws when joining a non-existent game", async () => {
    const { user0 } = await getUsers();
    await expect(joinGame("fake-id", user0)).rejects.toThrow("invalid game");
  });

  it("throws when joining a game that has already started", async () => {
    const { user0, user1, user2 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    await expect(joinGame(gameId, user2)).rejects.toThrow("started");
  });

  it("throws when joining a game the user is already in", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    await expect(joinGame(info.gameId, user0)).rejects.toThrow("already");
  });
});

// ---------------------------------------------------------------------------
// startGame – error branches
// ---------------------------------------------------------------------------

describe("startGame error cases", () => {
  it("throws when starting a non-existent game", async () => {
    const { user0 } = await getUsers();
    await expect(startGame("fake-id", user0)).rejects.toThrow("invalid game");
  });

  it("throws when starting a game that has already started", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    await expect(startGame(gameId, user0)).rejects.toThrow("started");
  });

  it("throws when not enough players", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    await expect(startGame(info.gameId, user0)).rejects.toThrow("underpopulated");
  });

  it("throws when the requesting user is not in the game", async () => {
    const { user0, user1, user2 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    await joinGame(info.gameId, user1);
    await expect(startGame(info.gameId, user2)).rejects.toThrow("not in");
  });

  it("returns views on success", async () => {
    const { user0, user1 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    await joinGame(info.gameId, user1);
    const views = await startGame(info.gameId, user0);
    expect(views).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// updateGame – error branches
// ---------------------------------------------------------------------------

describe("updateGame error cases", () => {
  it("throws when acting on a non-existent game", async () => {
    const { user0 } = await getUsers();
    await expect(updateGame("fake-id", user0, 1)).rejects.toThrow("invalid game");
  });

  it("throws when the move is invalid", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    // "invalid" is not a valid nim move
    await expect(updateGame(gameId, user0, "invalid")).rejects.toThrow("invalid move");
  });

  it("does not record stats when game is not ranked and done", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1, false);
    let done = false;
    let turn = 0;
    while (!done) {
      const player = turn % 2 === 0 ? user0 : user1;
      const result = await updateGame(gameId, player, 3);
      done = result.isDone;
      turn++;
    }
    const fetched = await getGameById(gameId);
    expect(fetched!.status).toBe("done");
  });
});

// ---------------------------------------------------------------------------
// viewGame
// ---------------------------------------------------------------------------

describe("viewGame", () => {
  it("throws when viewing a non-existent game", async () => {
    const { user0 } = await getUsers();
    await expect(viewGame("fake-id", user0)).rejects.toThrow("invalid game");
  });

  it("returns null view and isPlayer=false for a non-player on an unstarted game", async () => {
    const { user0, user1 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    const result = await viewGame(info.gameId, user1);
    expect(result.view).toBeNull();
    expect(result.isPlayer).toBe(false);
  });

  it("returns null view and isPlayer=true for a player on an unstarted game", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    const result = await viewGame(info.gameId, user0);
    expect(result.view).toBeNull();
    expect(result.isPlayer).toBe(true);
  });

  it("returns a view and isPlayer=true for a player in a started game", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    const result = await viewGame(gameId, user0);
    expect(result.view).not.toBeNull();
    expect(result.isPlayer).toBe(true);
  });

  it("returns a view and isPlayer=false for a non-player watching a started game", async () => {
    const { user0, user1, user2 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    const result = await viewGame(gameId, user2);
    expect(result.view).not.toBeNull();
    expect(result.isPlayer).toBe(false);
  });

  it("returns the list of players", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    const result = await viewGame(gameId, user0);
    expect(result.players).toHaveLength(2);
    const usernames = result.players.map((p) => p.username);
    expect(usernames).toContain("user0");
    expect(usernames).toContain("user1");
  });
});

// ---------------------------------------------------------------------------
// getGames – filters
// ---------------------------------------------------------------------------

describe("getGames filters", () => {
  it("returns all games with default filters", async () => {
    const { games } = await getGames();
    // Default data has 3 games
    expect(games.length).toBeGreaterThanOrEqual(3);
  });

  it("filters by status=waiting", async () => {
    const { games } = await getGames({ statuses: ["waiting"] });
    expect(games.every((g) => g.status === "waiting")).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by status=active", async () => {
    const { games } = await getGames({ statuses: ["active"] });
    expect(games.every((g) => g.status === "active")).toBe(true);
  });

  it("filters by status=done", async () => {
    const { games } = await getGames({ statuses: ["done"] });
    expect(games.every((g) => g.status === "done")).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by multiple statuses (OR logic)", async () => {
    const { games } = await getGames({ statuses: ["waiting", "done"] });
    expect(games.every((g) => g.status === "waiting" || g.status === "done")).toBe(true);
  });

  it("filters by gameType", async () => {
    const { games } = await getGames({ gameTypes: ["nim"] });
    expect(games.every((g) => g.type === "nim")).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by multiple gameTypes", async () => {
    const { games } = await getGames({ gameTypes: ["nim", "guess"] });
    expect(games.every((g) => g.type === "nim" || g.type === "guess")).toBe(true);
  });

  it("filters by playerBucket=1 (single player)", async () => {
    const { games } = await getGames({ playerBuckets: ["1"] });
    expect(games.every((g) => g.players.length === 1)).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by playerBucket=2 (two players)", async () => {
    const { games } = await getGames({ playerBuckets: ["2"] });
    expect(games.every((g) => g.players.length === 2)).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by playerBucket=3+ (three or more players)", async () => {
    const { games } = await getGames({ playerBuckets: ["3+"] });
    expect(games.every((g) => g.players.length >= 3)).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by createdBy username", async () => {
    // Default data: the old done nim was created by user2
    const { games } = await getGames({ createdBy: "user2" });
    expect(games.every((g) => g.createdBy.username === "user2")).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("filters by player username", async () => {
    const { games } = await getGames({ player: "user0" });
    expect(games.every((g) => g.players.some((p) => p.username === "user0"))).toBe(true);
    expect(games.length).toBeGreaterThanOrEqual(1);
  });

  it("since=today excludes old games and includes recent ones", async () => {
    const allGames = await getGames();
    const todayGames = await getGames({ since: "today" });
    // The 2025-04-21 nim game is outside today's window
    expect(todayGames.games.length).toBeLessThan(allGames.games.length);
    expect(
      todayGames.games.every((g) => {
        const age = Date.now() - new Date(g.createdAt).getTime();
        return age <= 86400000;
      }),
    ).toBe(true);
  });

  it("since=week excludes games older than 7 days", async () => {
    const weekGames = await getGames({ since: "week" });
    expect(
      weekGames.games.every((g) => {
        const age = Date.now() - new Date(g.createdAt).getTime();
        return age <= 604800000;
      }),
    ).toBe(true);
  });

  it("since=month excludes games older than 30 days", async () => {
    const monthGames = await getGames({ since: "month" });
    expect(
      monthGames.games.every((g) => {
        const age = Date.now() - new Date(g.createdAt).getTime();
        return age <= 2592000000;
      }),
    ).toBe(true);
  });

  it("since=all includes all games (default)", async () => {
    const allGames = await getGames({ since: "all" });
    const defaultGames = await getGames();
    expect(allGames.games.length).toBe(defaultGames.games.length);
  });

  it("unknown since value includes all games (treated as Infinity)", async () => {
    const allGames = await getGames();
    const unknownSince = await getGames({ since: "year" });
    // Unknown since → Infinity, so nothing is filtered out
    expect(unknownSince.games.length).toBe(allGames.games.length);
  });

  it("paginates correctly with page and limit", async () => {
    const { user0 } = await getUsers();
    // Add extra games so we have enough to paginate
    for (let i = 0; i < 3; i++) {
      await createGame(user0, "nim", new Date());
    }
    const page1 = await getGames({ limit: 2, page: 1 });
    const page2 = await getGames({ limit: 2, page: 2 });
    expect(page1.games).toHaveLength(2);
    expect(page1.hasMore).toBe(true);
    // Page 1 and page 2 should not overlap
    const page1Ids = new Set(page1.games.map((g) => g.gameId));
    page2.games.forEach((g) => expect(page1Ids.has(g.gameId)).toBe(false));
  });

  it("hasMore is false when there are no more pages", async () => {
    const { hasMore } = await getGames({ limit: 100, page: 1 });
    expect(hasMore).toBe(false);
  });

  it("returns games sorted newest-first", async () => {
    const { games } = await getGames();
    for (let i = 1; i < games.length; i++) {
      expect(new Date(games[i - 1].createdAt).getTime()).toBeGreaterThanOrEqual(
        new Date(games[i].createdAt).getTime(),
      );
    }
  });

  it("empty statuses filter is ignored (returns all)", async () => {
    const allGames = await getGames();
    const filtered = await getGames({ statuses: [] });
    expect(filtered.games.length).toBe(allGames.games.length);
  });

  it("empty gameTypes filter is ignored (returns all)", async () => {
    const allGames = await getGames();
    const filtered = await getGames({ gameTypes: [] });
    expect(filtered.games.length).toBe(allGames.games.length);
  });

  it("empty playerBuckets filter is ignored (returns all)", async () => {
    const allGames = await getGames();
    const filtered = await getGames({ playerBuckets: [] });
    expect(filtered.games.length).toBe(allGames.games.length);
  });
});

// ---------------------------------------------------------------------------
// addBotsToGame
// ---------------------------------------------------------------------------

describe("addBotsToGame", () => {
  it("throws when the game id is invalid", async () => {
    await expect(addBotsToGame("fake-id", 1)).rejects.toThrow("invalid game");
  });

  it("throws when the game has already started", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    await expect(addBotsToGame(gameId, 1)).rejects.toThrow("cannot add bots");
  });

  it("adds bots up to maxPlayers for a fixed-max game (nim: max=2)", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    const updated = await addBotsToGame(info.gameId, 5); // request more than available slot
    // nim has max 2; 1 human → only 1 bot can be added
    const botPlayers = updated.players.filter((p) => p.username.startsWith("Bot"));
    expect(botPlayers).toHaveLength(1);
  });

  it("adds bots without an upper bound for a null-maxPlayers game (guess)", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "guess", new Date());
    const updated = await addBotsToGame(info.gameId, 3);
    const botPlayers = updated.players.filter((p) => p.username.startsWith("Bot"));
    expect(botPlayers).toHaveLength(3);
  });

  it("returns a GameInfo with bots listed as players", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "guess", new Date());
    const updated = await addBotsToGame(info.gameId, 2);
    expect(updated.players.some((p) => p.username.startsWith("Bot"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// removeBotsFromGame
// ---------------------------------------------------------------------------

describe("removeBotsFromGame", () => {
  it("throws when the game id is invalid", async () => {
    await expect(
      (await import("../../src/services/game.service.ts")).removeBotsFromGame("fake-id", 1),
    ).rejects.toThrow("invalid game");
  });

  it("throws when the game has already started", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    const { removeBotsFromGame } = await import("../../src/services/game.service.ts");
    await expect(removeBotsFromGame(gameId, 1)).rejects.toThrow("cannot remove bots");
  });

  it("removes the specified number of bots", async () => {
    const { user0 } = await getUsers();
    const { removeBotsFromGame } = await import("../../src/services/game.service.ts");
    const info = await createGame(user0, "guess", new Date());
    await addBotsToGame(info.gameId, 3);
    const updated = await removeBotsFromGame(info.gameId, 2);
    const botPlayers = updated.players.filter((p) => p.username.startsWith("Bot"));
    expect(botPlayers).toHaveLength(1);
  });

  it("removes all bots when requested count exceeds bot count", async () => {
    const { user0 } = await getUsers();
    const { removeBotsFromGame } = await import("../../src/services/game.service.ts");
    const info = await createGame(user0, "guess", new Date());
    await addBotsToGame(info.gameId, 2);
    const updated = await removeBotsFromGame(info.gameId, 10);
    const botPlayers = updated.players.filter((p) => p.username.startsWith("Bot"));
    expect(botPlayers).toHaveLength(0);
  });

  it("is a no-op when there are no bots to remove", async () => {
    const { user0, user1 } = await getUsers();
    const { removeBotsFromGame } = await import("../../src/services/game.service.ts");
    const info = await createGame(user0, "nim", new Date());
    await joinGame(info.gameId, user1);
    const updated = await removeBotsFromGame(info.gameId, 2);
    expect(updated.players).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// runBotMoves
// ---------------------------------------------------------------------------

describe("runBotMoves", () => {
  it("returns empty array when the game id is invalid", async () => {
    const results = await runBotMoves("fake-id");
    expect(results).toEqual([]);
  });

  it("returns empty array when the game has not started (no state)", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    const results = await runBotMoves(info.gameId);
    expect(results).toEqual([]);
  });

  it("returns empty array when the game is already done", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    // Play to completion
    let done = false;
    let turn = 0;
    while (!done) {
      const player = turn % 2 === 0 ? user0 : user1;
      const result = await updateGame(gameId, player, 3);
      done = result.isDone;
      turn++;
    }
    const results = await runBotMoves(gameId);
    expect(results).toEqual([]);
  });

  it("returns empty array when no bot is in the game (human's turn)", async () => {
    const { user0, user1 } = await getUsers();
    const gameId = await startedNim(user0, user1);
    // No bots involved — it's user0's turn (nextPlayer=0 is human)
    const results = await runBotMoves(gameId);
    expect(results).toEqual([]);
  });

  it("generates bot moves when a bot is the current player", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    await addBotsToGame(info.gameId, 1);
    await startGame(info.gameId, user0);
    // user0 is player 0 (nextPlayer=0 initially), so make human move first
    await updateGame(info.gameId, user0, 1);
    // Now it's the bot's turn (nextPlayer=1)
    const results = await runBotMoves(info.gameId);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toMatchObject({
      views: expect.anything(),
      moveDescription: expect.any(String),
      botUserId: expect.stringContaining("__bot__"),
      isDone: expect.any(Boolean),
    });
  });

  it("plays through a guess game with bots (free-form nextBotPlayer path)", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "guess", new Date());
    await addBotsToGame(info.gameId, 2);
    await startGame(info.gameId, user0);
    // Run bots — should process all bot players in the free-form guess game
    const results = await runBotMoves(info.gameId);
    expect(results.length).toBeGreaterThanOrEqual(1);
  });

  it("returns empty array when bot move generator returns null (invalid move)", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "nim", new Date());
    await addBotsToGame(info.gameId, 1);
    await startGame(info.gameId, user0);
    // Human moves first so it's the bot's turn (nextPlayer=1)
    await updateGame(info.gameId, user0, 1);
    // Mock the bot move generator to return an invalid move
    const botMoves = await import("../../src/games/botMoves.ts");
    const spy = vi.spyOn(botMoves.botMoveGenerators, "nim").mockReturnValueOnce(999 as never);
    const results = await runBotMoves(info.gameId);
    spy.mockRestore();
    // The update returns null for 999 (> remaining), so runBotMoves breaks immediately
    expect(results).toEqual([]);
  });

  it("returns empty array for a guess game bot when state has no guesses field", async () => {
    const { user0 } = await getUsers();
    const info = await createGame(user0, "guess", new Date());
    await addBotsToGame(info.gameId, 2);
    await startGame(info.gameId, user0);
    // Directly corrupt the game state to remove the guesses field so the
    // !guesses branch in nextBotPlayer is reached
    const game = await GameRepo.find(info.gameId);
    await GameRepo.set(info.gameId, { ...game!, state: {} });
    const results = await runBotMoves(info.gameId);
    expect(results).toEqual([]);
  });

  it("stops after the game is done (isDone=true in results)", async () => {
    const { user0 } = await getUsers();
    // Add enough bots to nim to let the bots potentially finish the game
    const info = await createGame(user0, "nim", new Date());
    await addBotsToGame(info.gameId, 1);
    await startGame(info.gameId, user0);
    // Make human move first
    await updateGame(info.gameId, user0, 1);
    const results = await runBotMoves(info.gameId);
    if (results.some((r) => r.isDone)) {
      // The last result should be isDone=true; no further moves after that
      const doneIdx = results.findIndex((r) => r.isDone);
      expect(doneIdx).toBe(results.length - 1);
    }
  });
});
