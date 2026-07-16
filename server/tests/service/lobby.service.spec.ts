import { describe, it, expect } from "vitest";
import { GameRepo, LobbyRepo } from "../../src/repository.ts";
import {
  getLobbyById,
  createLobby,
  joinLobby,
  startLobby,
} from "../../src/services/lobby.service.ts";
import { checkAuth } from "../../src/services/auth.service.ts";
import { getCommunities } from "../../src/services/community.service.ts";

// this branch in populateLobbyInfo can't be hit via REST because there's
// no endpoint to finish a game — moves are socket-only. so we test it here
// by directly marking the game as done in the repo.
describe("populateLobbyInfo game-done sync", () => {
  it("syncs lobby status to finished when the underlying game is done", async () => {
    const communities = await getCommunities();
    const nim = communities.find((c) => c.name === "Nim Enthusiasts")!;

    const user0 = await checkAuth({ username: "user0", password: "pwd0000" });
    const user1 = await checkAuth({ username: "user1", password: "pwd1111" });

    const lobby = await createLobby(
      user0!,
      { communityId: nim.communityId, gameType: "nim", maxPlayers: 2 },
      new Date(),
    );
    await joinLobby(lobby!.lobbyId, user1!);
    const started = await startLobby(lobby!.lobbyId, user0!);
    expect(started!.status).toBe("in_progress");

    // mark the game as done directly — simulates a completed game
    const game = await GameRepo.find(started!.gameId!);
    await GameRepo.set(started!.gameId!, { ...game!, done: true });

    // lobby fetch should now sync status to finished
    const result = await getLobbyById(lobby!.lobbyId);
    expect(result!.status).toBe("finished");

    // and the record in the db should be updated too
    const record = await LobbyRepo.find(lobby!.lobbyId);
    expect(record!.status).toBe("finished");
  });
});
