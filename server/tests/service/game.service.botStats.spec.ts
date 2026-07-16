import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGame,
  joinGame,
  startGame,
  updateGame,
  addBotsToGame,
  runBotMoves,
} from "../../src/services/game.service.ts";
import { getPlayerStats } from "../../src/services/playerStats.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import type { UserWithId } from "../../src/types.ts";

let user0: UserWithId;
let user1: UserWithId;

beforeEach(async () => {
  user0 = (await getUserByUsername("user0"))!;
  user1 = (await getUserByUsername("user1"))!;
});

async function setupNimGame(
  humans: UserWithId[],
  botCount: number,
  ranked = true,
): Promise<string> {
  const info = await createGame(humans[0], "nim", new Date(), ranked);
  for (let i = 1; i < humans.length; i++) {
    await joinGame(info.gameId, humans[i]);
  }
  if (botCount > 0) {
    await addBotsToGame(info.gameId, botCount);
  }
  await startGame(info.gameId, humans[0]);
  return info.gameId;
}

async function playNimToEnd(gameId: string, p0: UserWithId, p1: UserWithId) {
  let done = false;
  let turn = 0;
  while (!done) {
    const player = turn % 2 === 0 ? p0 : p1;
    const result = await updateGame(gameId, player, 3);
    done = result.isDone;
    turn++;
  }
}

async function playHumanVsBotNim(gameId: string, human: UserWithId) {
  let done = false;
  for (let i = 0; i < 30 && !done; i++) {
    try {
      const result = await updateGame(gameId, human, 3);
      done = result.isDone;
    } catch {
      break;
    }
    if (!done) {
      const botResults = await runBotMoves(gameId);
      done = botResults.some((r) => r.isDone);
    }
  }
}

describe("bot games do not affect stats (practice matches)", () => {
  it("should NOT record stats when a human plays against a bot", async () => {
    const gameId = await setupNimGame([user0], 1, true);
    await playHumanVsBotNim(gameId, user0);

    const stats = await getPlayerStats(user0.userId);
    if (stats) {
      expect(stats.byGame.nim).toBeUndefined();
      expect(stats.totals.gamesPlayed).toBe(0);
    }
  });

  it("should NOT record stats for ANY human when multiple humans play with a bot", async () => {
    // Use "guess" because it supports 3+ players (nim caps at 2)
    const info = await createGame(user0, "guess", new Date(), true);
    await joinGame(info.gameId, user1);
    await addBotsToGame(info.gameId, 1);
    await startGame(info.gameId, user0);

    // Let the bot go first
    await runBotMoves(info.gameId);
    // Both humans guess
    await updateGame(info.gameId, user0, 50);
    const result = await updateGame(info.gameId, user1, 75);
    expect(result.isDone).toBe(true);

    const stats0 = await getPlayerStats(user0.userId);
    const stats1 = await getPlayerStats(user1.userId);
    if (stats0) {
      expect(stats0.byGame.guess).toBeUndefined();
      expect(stats0.totals.gamesPlayed).toBe(0);
    }
    if (stats1) {
      expect(stats1.byGame.guess).toBeUndefined();
      expect(stats1.totals.gamesPlayed).toBe(0);
    }
  });

  it("SHOULD record stats when only humans play a ranked game", async () => {
    const gameId = await setupNimGame([user0, user1], 0, true);
    await playNimToEnd(gameId, user0, user1);

    const stats0 = await getPlayerStats(user0.userId);
    const stats1 = await getPlayerStats(user1.userId);
    expect(stats0).not.toBeNull();
    expect(stats0!.byGame.nim).toBeDefined();
    expect(stats0!.byGame.nim!.gamesPlayed).toBe(1);

    expect(stats1).not.toBeNull();
    expect(stats1!.byGame.nim).toBeDefined();
    expect(stats1!.byGame.nim!.gamesPlayed).toBe(1);

    const totalGames = stats0!.byGame.nim!.wins + stats0!.byGame.nim!.losses;
    expect(totalGames).toBe(1);
  });

  it("should not record stats even for an unranked game with bots", async () => {
    const gameId = await setupNimGame([user0], 1, false);
    await playHumanVsBotNim(gameId, user0);

    const stats = await getPlayerStats(user0.userId);
    if (stats) {
      expect(stats.byGame.nim).toBeUndefined();
      expect(stats.totals.gamesPlayed).toBe(0);
    }
  });
});

describe("recordGameOutcomes spy verification", () => {
  it("should call recordGameOutcomes for humans-only ranked game", async () => {
    const spy = vi.spyOn(
      await import("../../src/services/playerStats.service.ts"),
      "recordGameOutcomes",
    );

    const gameId = await setupNimGame([user0, user1], 0, true);
    await playNimToEnd(gameId, user0, user1);

    expect(spy).toHaveBeenCalledTimes(1);
    const [userIds] = spy.mock.calls[0];
    expect(userIds).toContain(user0.userId);
    expect(userIds).toContain(user1.userId);
    spy.mockRestore();
  });

  it("should NOT call recordGameOutcomes when bots are present", async () => {
    const spy = vi.spyOn(
      await import("../../src/services/playerStats.service.ts"),
      "recordGameOutcomes",
    );

    const gameId = await setupNimGame([user0], 1, true);
    await playHumanVsBotNim(gameId, user0);

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
