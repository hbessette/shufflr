import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameServer, GameServerSocket } from "../src/types.ts";
import { logSocketError } from "../src/controllers/socket.controller.ts";
import {
  socketWatch,
  socketJoinAsPlayer,
  socketAddBots,
  socketRemoveBots,
  socketStart,
  socketMakeMove,
} from "../src/controllers/game.controller.ts";
import { createGame, joinGame, startGame, addBotsToGame } from "../src/services/game.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";

vi.mock(import("../src/controllers/socket.controller.ts"), () => ({
  logSocketError: vi.fn(),
}));

const MockGameServer = vi.fn(
  class {
    to = vi.fn(() => this);
    emit = vi.fn();
    sockets = { adapter: { rooms: new Map<string, Set<string>>() } };
  },
);

const MockGameServerSocket = vi.fn(
  class {
    id = "mock-game-socket";
    rooms: Set<string> = new Set(["mock-game-socket"]);
    join = vi.fn();
    leave = vi.fn();
    emit = vi.fn();
    to = vi.fn(() => this);
  },
);

const mockServer = new MockGameServer() as unknown as GameServer;
const mockSocket = new MockGameServerSocket() as unknown as GameServerSocket;

const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };
const badAuth = { username: "user1", password: "wrong" };

afterEach(() => {
  vi.resetAllMocks();
  (mockSocket as unknown as { rooms: Set<string> }).rooms = new Set(["mock-game-socket"]);
});

// ─── socketWatch ──────────────────────────────────────────────────────────────

describe("socketWatch", () => {
  it("calls logSocketError for invalid auth", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketWatch(mockSocket, mockServer)({ auth: badAuth, payload: game.gameId });

    expect(logSocketError).toHaveBeenCalledOnce();
    expect(mockSocket.join).not.toHaveBeenCalled();
  });

  it("calls logSocketError for a non-string payload", async () => {
    await socketWatch(mockSocket, mockServer)({ auth: auth1, payload: 42 });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an unknown game id", async () => {
    await socketWatch(mockSocket, mockServer)({ auth: auth1, payload: "not-a-real-id" });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("joins only the game room when the user is not a player", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    // user2 is not a player — only watches
    await socketWatch(mockSocket, mockServer)({ auth: auth2, payload: game.gameId });

    expect(logSocketError).not.toHaveBeenCalled();
    expect(mockSocket.join).toHaveBeenCalledExactlyOnceWith([game.gameId]);
  });

  it("joins game room and user-specific room when the user is a player", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketWatch(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    expect(logSocketError).not.toHaveBeenCalled();
    expect(mockSocket.join).toHaveBeenCalledExactlyOnceWith([
      game.gameId,
      `${game.gameId}-${user1.userId}`,
    ]);
  });

  it("emits gameWatched with null view for a waiting (not-started) game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketWatch(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    expect(mockSocket.emit).toHaveBeenCalledExactlyOnceWith(
      "gameWatched",
      expect.objectContaining({ gameId: game.gameId, view: null }),
    );
  });

  it("emits gameWatched with the player list", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketWatch(mockSocket, mockServer)({ auth: auth2, payload: game.gameId });

    const [, payload] = (mockSocket.emit as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(payload.players).toHaveLength(1);
    expect(payload.players[0]).toMatchObject({ username: "user1" });
  });

  it("emits gameWatched with a non-null view for a started game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);
    await startGame(game.gameId, user1);

    await socketWatch(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    const [, payload] = (mockSocket.emit as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(payload.view).not.toBeNull();
  });
});

// ─── socketJoinAsPlayer ───────────────────────────────────────────────────────

describe("socketJoinAsPlayer", () => {
  it("calls logSocketError for invalid auth", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketJoinAsPlayer(mockSocket, mockServer)({ auth: badAuth, payload: game.gameId });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an unknown game id", async () => {
    await socketJoinAsPlayer(
      mockSocket,
      mockServer,
    )({
      auth: auth2,
      payload: "not-a-real-id",
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError when joining a game you are already in", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketJoinAsPlayer(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError when joining an already-started game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);
    await startGame(game.gameId, user1);

    await socketJoinAsPlayer(
      mockSocket,
      mockServer,
    )({
      auth: { username: "user3", password: "pwd3333" },
      payload: game.gameId,
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("emits gamePlayersUpdated to the game room after joining", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketJoinAsPlayer(mockSocket, mockServer)({ auth: auth2, payload: game.gameId });

    expect(logSocketError).not.toHaveBeenCalled();
    expect(mockServer.to).toHaveBeenCalledWith(game.gameId);
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gamePlayersUpdated",
      expect.arrayContaining([
        expect.objectContaining({ username: "user1" }),
        expect.objectContaining({ username: "user2" }),
      ]),
    );
  });

  it("joins the user-specific room after a successful join", async () => {
    const user2 = (await getUserByUsername("user2"))!;
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketJoinAsPlayer(mockSocket, mockServer)({ auth: auth2, payload: game.gameId });

    expect(mockSocket.join).toHaveBeenCalledWith(`${game.gameId}-${user2.userId}`);
  });

  it("auto-starts a nim game when the second player joins (maxPlayers = 2)", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    await socketJoinAsPlayer(mockSocket, mockServer)({ auth: auth2, payload: game.gameId });

    // sendViewUpdates broadcasts watchers view and per-player views
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gameStateUpdated",
      expect.objectContaining({ forPlayer: false }),
    );
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gameStateUpdated",
      expect.objectContaining({ forPlayer: true }),
    );
  });

  it("does not join userRoom again if the socket is already in it", async () => {
    const user2 = (await getUserByUsername("user2"))!;
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());

    // Pre-populate the socket's rooms to simulate already being in the user room
    (mockSocket as unknown as { rooms: Set<string> }).rooms.add(`${game.gameId}-${user2.userId}`);

    await socketJoinAsPlayer(mockSocket, mockServer)({ auth: auth2, payload: game.gameId });

    expect(mockSocket.join).not.toHaveBeenCalledWith(`${game.gameId}-${user2.userId}`);
  });
});

// ─── socketAddBots ────────────────────────────────────────────────────────────

describe("socketAddBots", () => {
  it("calls logSocketError for invalid auth", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());

    await socketAddBots(
      mockSocket,
      mockServer,
    )({
      auth: badAuth,
      payload: { gameId: game.gameId, count: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for a malformed payload", async () => {
    await socketAddBots(mockSocket, mockServer)({ auth: auth1, payload: "bad" });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for a count below the minimum (0)", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());

    await socketAddBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, count: 0 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an unknown game id", async () => {
    await socketAddBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: "not-a-real-id", count: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("emits gamePlayersUpdated with the bot included", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());

    await socketAddBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, count: 1 },
    });

    expect(logSocketError).not.toHaveBeenCalled();
    expect(mockServer.to).toHaveBeenCalledWith(game.gameId);

    const playersUpdate = (mockServer.emit as ReturnType<typeof vi.fn>).mock.calls.find(
      (c) => c[0] === "gamePlayersUpdated",
    );
    expect(playersUpdate).toBeDefined();
    expect(playersUpdate![1]).toHaveLength(2); // user1 + 1 bot
    expect(playersUpdate![1][1]).toMatchObject({ username: "Bot 1" });
  });

  it("adds multiple bots in one call", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());

    await socketAddBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, count: 3 },
    });

    const playersUpdate = (mockServer.emit as ReturnType<typeof vi.fn>).mock.calls.find(
      (c) => c[0] === "gamePlayersUpdated",
    );
    expect(playersUpdate![1]).toHaveLength(4); // user1 + 3 bots
  });
});

// ─── socketRemoveBots ─────────────────────────────────────────────────────────

describe("socketRemoveBots", () => {
  it("calls logSocketError for invalid auth", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());

    await socketRemoveBots(
      mockSocket,
      mockServer,
    )({
      auth: badAuth,
      payload: { gameId: game.gameId, count: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an unknown game id", async () => {
    await socketRemoveBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: "not-a-real-id", count: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("emits gamePlayersUpdated with the bot removed", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());
    await addBotsToGame(game.gameId, 2);

    await socketRemoveBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, count: 1 },
    });

    expect(logSocketError).not.toHaveBeenCalled();
    const playersUpdate = (mockServer.emit as ReturnType<typeof vi.fn>).mock.calls.find(
      (c) => c[0] === "gamePlayersUpdated",
    );
    expect(playersUpdate![1]).toHaveLength(2); // user1 + 1 remaining bot
  });

  it("emits gamePlayersUpdated unchanged when there are no bots to remove", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "crazyEights", new Date());

    await socketRemoveBots(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, count: 1 },
    });

    expect(logSocketError).not.toHaveBeenCalled();
    const playersUpdate = (mockServer.emit as ReturnType<typeof vi.fn>).mock.calls.find(
      (c) => c[0] === "gamePlayersUpdated",
    );
    expect(playersUpdate![1]).toHaveLength(1); // still just user1
  });
});

// ─── socketStart ──────────────────────────────────────────────────────────────

describe("socketStart", () => {
  it("calls logSocketError for invalid auth", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "guess", new Date());
    await joinGame(game.gameId, user2);

    await socketStart(mockSocket, mockServer)({ auth: badAuth, payload: game.gameId });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an unknown game id", async () => {
    await socketStart(mockSocket, mockServer)({ auth: auth1, payload: "not-a-real-id" });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError when fewer than minPlayers are present", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date()); // needs 2, only has 1

    await socketStart(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError when the game has already started", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);
    await startGame(game.gameId, user1);

    await socketStart(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError when the user is not a player in the game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);

    // user3 is not in the game
    await socketStart(
      mockSocket,
      mockServer,
    )({
      auth: { username: "user3", password: "pwd3333" },
      payload: game.gameId,
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("broadcasts gameStateUpdated to the game room and each player's room", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "guess", new Date());
    await joinGame(game.gameId, user2);

    await socketStart(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    expect(logSocketError).not.toHaveBeenCalled();
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gameStateUpdated",
      expect.objectContaining({ forPlayer: false }),
    );
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gameStateUpdated",
      expect.objectContaining({ forPlayer: true }),
    );
  });

  it("broadcasts to the game room (watchers) and both player rooms", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "guess", new Date());
    await joinGame(game.gameId, user2);

    await socketStart(mockSocket, mockServer)({ auth: auth1, payload: game.gameId });

    const toArgs = (mockServer.to as ReturnType<typeof vi.fn>).mock.calls.map(
      (c) => c[0] as string,
    );
    expect(toArgs).toContain(game.gameId);
    expect(toArgs).toContain(`${game.gameId}-${user1.userId}`);
    expect(toArgs).toContain(`${game.gameId}-${user2.userId}`);
  });
});

// ─── socketMakeMove ───────────────────────────────────────────────────────────

describe("socketMakeMove", () => {
  async function createStartedNimGame() {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "nim", new Date());
    await joinGame(game.gameId, user2);
    await startGame(game.gameId, user1);
    return { game, user1, user2 };
  }

  it("calls logSocketError for invalid auth", async () => {
    const { game } = await createStartedNimGame();

    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: badAuth,
      payload: { gameId: game.gameId, move: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for a malformed payload", async () => {
    await socketMakeMove(mockSocket, mockServer)({ auth: auth1, payload: "bad" });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an unknown game id", async () => {
    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: "not-a-real-id", move: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError for an invalid move value (out of nim range)", async () => {
    const { game } = await createStartedNimGame();

    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, move: 100 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("calls logSocketError when a player moves out of turn", async () => {
    const { game } = await createStartedNimGame();

    // nim starts with nextPlayer = 0 (user1); user2 (index 1) moves first
    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth2,
      payload: { gameId: game.gameId, move: 1 },
    });

    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("runs broadcastBotMoves after a human move in a bot game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const game = await createGame(user1, "nim", new Date());
    await addBotsToGame(game.gameId, 1);
    await startGame(game.gameId, user1);

    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, move: 1 },
    });

    expect(logSocketError).not.toHaveBeenCalled();
    const stateUpdates = (mockServer.emit as ReturnType<typeof vi.fn>).mock.calls.filter(
      (c) => c[0] === "gameStateUpdated",
    );
    expect(stateUpdates.length).toBeGreaterThanOrEqual(4);
  });

  it("emits gameStateUpdated to watchers and players after a valid move", async () => {
    const { game } = await createStartedNimGame();

    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, move: 1 },
    });

    expect(logSocketError).not.toHaveBeenCalled();
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gameStateUpdated",
      expect.objectContaining({ forPlayer: false }),
    );
    expect(mockServer.emit).toHaveBeenCalledWith(
      "gameStateUpdated",
      expect.objectContaining({ forPlayer: true }),
    );
  });

  it("emits chatMoveLog to the chat room after a valid move", async () => {
    const { game } = await createStartedNimGame();

    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, move: 1 },
    });

    expect(mockServer.emit).toHaveBeenCalledWith("chatMoveLog", expect.any(Object));
  });

  it("broadcasts leaderboard updates when a human move ends the game", async () => {
    const user1 = (await getUserByUsername("user1"))!;
    const user2 = (await getUserByUsername("user2"))!;
    const game = await createGame(user1, "nim", new Date(), true);
    await joinGame(game.gameId, user2);
    await startGame(game.gameId, user1);

    // Nim starts with 21 tokens; drain them by alternating moves
    let remaining = 21;
    let turn = 0;
    while (remaining > 0) {
      const take = Math.min(3, remaining);
      const auth = turn % 2 === 0 ? auth1 : auth2;
      await socketMakeMove(
        mockSocket,
        mockServer,
      )({
        auth,
        payload: { gameId: game.gameId, move: take },
      });
      remaining -= take;
      turn++;
    }

    expect(logSocketError).not.toHaveBeenCalled();
    const toArgs = (mockServer.to as ReturnType<typeof vi.fn>).mock.calls.map(
      (c): string => c[0] as string,
    );
    expect(toArgs).toContain(game.chat);
  });

  it("chatMoveLog description includes the number of tokens taken", async () => {
    const { game } = await createStartedNimGame();

    await socketMakeMove(
      mockSocket,
      mockServer,
    )({
      auth: auth1,
      payload: { gameId: game.gameId, move: 2 },
    });

    const moveLogCall = (mockServer.emit as ReturnType<typeof vi.fn>).mock.calls.find(
      (c) => c[0] === "chatMoveLog",
    );
    expect(moveLogCall![1].moveDescription).toContain("two tokens");
  });
});
