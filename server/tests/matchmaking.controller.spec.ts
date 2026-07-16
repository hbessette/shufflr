import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameServer, GameServerSocket } from "../src/types.ts";
import { logSocketError } from "../src/controllers/socket.controller.ts";
import { socketJoinQueue, socketLeaveQueue } from "../src/controllers/matchmaking.controller.ts";
import { getGameQueueSize, leaveQueue } from "../src/services/matchmaking.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";

vi.mock(import("../src/controllers/socket.controller.ts"), () => {
  return { logSocketError: vi.fn() };
});

const MockGameServer = vi.fn(
  class {
    to = vi.fn(() => this);
    emit = vi.fn();
  },
);

const MockGameServerSocket = vi.fn(
  class {
    id = "mock-mm-socket";
    join = vi.fn();
    emit = vi.fn();
    to = vi.fn(() => this);
  },
);

const mockServer = new MockGameServer() as unknown as GameServer;
const mockSocket = new MockGameServerSocket() as unknown as GameServerSocket;

const auth = { username: "user1", password: "pwd1111" };
const badAuth = { username: "user1", password: "wrong" };

afterEach(() => {
  vi.resetAllMocks();
});

describe("socketJoinQueue", () => {
  it("rejects invalid credentials and calls logSocketError", async () => {
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth: badAuth, payload: { gameKey: "nim", playerCount: 2 } });
    expect(logSocketError).toHaveBeenCalledExactlyOnceWith(mockSocket, new Error("Invalid auth"));
  });

  it("rejects an invalid game key and calls logSocketError", async () => {
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth, payload: { gameKey: "chess", playerCount: 2 } });
    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("adds the authenticated player to the nim queue", async () => {
    const user = (await getUserByUsername(auth.username))!;
    const sizeBefore = getGameQueueSize("nim");
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth, payload: { gameKey: "nim", playerCount: 2 } });
    expect(logSocketError).not.toHaveBeenCalled();
    expect(getGameQueueSize("nim")).toBe(sizeBefore + 1);
    leaveQueue(user.userId, "nim");
  });

  it("adds the authenticated player to the guess queue", async () => {
    const user = (await getUserByUsername(auth.username))!;
    const sizeBefore = getGameQueueSize("guess");
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth, payload: { gameKey: "guess", playerCount: 2 } });
    expect(logSocketError).not.toHaveBeenCalled();
    expect(getGameQueueSize("guess")).toBe(sizeBefore + 1);
    leaveQueue(user.userId, "guess");
  });

  it("does not add the same player twice to the same queue", async () => {
    const user = (await getUserByUsername(auth.username))!;
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth, payload: { gameKey: "nim", playerCount: 2 } });
    const sizeAfterFirst = getGameQueueSize("nim");
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth, payload: { gameKey: "nim", playerCount: 2 } });
    expect(getGameQueueSize("nim")).toBe(sizeAfterFirst);
    leaveQueue(user.userId, "nim");
  });
});

describe("socketLeaveQueue", () => {
  it("rejects invalid credentials and calls logSocketError", async () => {
    await socketLeaveQueue(mockSocket, mockServer)({ auth: badAuth, payload: "nim" });
    expect(logSocketError).toHaveBeenCalledExactlyOnceWith(mockSocket, new Error("Invalid auth"));
  });

  it("rejects an invalid game key and calls logSocketError", async () => {
    await socketLeaveQueue(mockSocket, mockServer)({ auth, payload: "notreal" });
    expect(logSocketError).toHaveBeenCalledOnce();
  });

  it("removes an authenticated player from the nim queue", async () => {
    const user = (await getUserByUsername(auth.username))!;
    await socketJoinQueue(
      mockSocket,
      mockServer,
    )({ auth, payload: { gameKey: "nim", playerCount: 2 } });
    const sizeAfterJoin = getGameQueueSize("nim");
    await socketLeaveQueue(mockSocket, mockServer)({ auth, payload: "nim" });
    expect(logSocketError).not.toHaveBeenCalled();
    expect(getGameQueueSize("nim")).toBe(sizeAfterJoin - 1);
    // Cleanup in case of test failure
    leaveQueue(user.userId, "nim");
  });

  it("is a no-op when the player is not in the queue", async () => {
    const sizeBefore = getGameQueueSize("nim");
    await socketLeaveQueue(mockSocket, mockServer)({ auth, payload: "nim" });
    expect(logSocketError).not.toHaveBeenCalled();
    expect(getGameQueueSize("nim")).toBe(sizeBefore);
  });
});
