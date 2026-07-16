import { describe, expect, it } from "vitest";
import { createGame, joinGame, startGame, updateGame } from "../../src/services/game.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";

describe("joinGame edge cases", () => {
  it("throws when joining a full game (maxPlayers reached)", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    // Nim has maxPlayers = 2
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);
    await expect(joinGame(game.gameId, user3)).rejects.toThrow("joining full");
  });
});

describe("updateGame edge cases", () => {
  it("throws when making a move in a game that hasn't started", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());
    await expect(updateGame(game.gameId, user1, 1)).rejects.toThrow("hadn't started");
  });

  it("throws when user is not a player in the game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const user3 = (await getUserByUsername("user3"))!;
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);
    await startGame(game.gameId, user1);
    await expect(updateGame(game.gameId, user3, 1)).rejects.toThrow("weren't playing");
  });
});
