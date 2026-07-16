import { describe, it, expect } from "vitest";
import supertest from "supertest";
import { app } from "../src/app.ts";

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };
const auth3 = { username: "user3", password: "pwd3333" };
const authBad = { username: "user0", password: "wrong" };

// helper to get the "Nim Enthusiasts" community id from seeded data
async function getNimCommunityId(): Promise<string> {
  const res = await supertest(app).get("/api/community/list");
  const nim = (res.body as { name: string; communityId: string }[]).find(
    (c) => c.name === "Nim Enthusiasts",
  );
  return nim!.communityId;
}

describe("GET /api/lobby/list", () => {
  it("returns an empty array when theres no lobbies", async () => {
    const res = await supertest(app).get("/api/lobby/list");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe("POST /api/lobby/create", () => {
  it("returns 400 for a malformed request body", async () => {
    const res = await supertest(app).post("/api/lobby/create").send({ bad: "data" });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("error");
  });

  it("returns 403 for invalid credentials", async () => {
    const communityId = await getNimCommunityId();
    const res = await supertest(app)
      .post("/api/lobby/create")
      .send({
        auth: authBad,
        payload: { communityId, gameType: "nim", maxPlayers: 2 },
      });
    expect(res.status).toBe(403);
  });

  it("returns 403 if user is not a member of the community", async () => {
    const communityId = await getNimCommunityId();
    // user3 is not a member of Nim Enthusiasts
    const res = await supertest(app)
      .post("/api/lobby/create")
      .send({
        auth: auth3,
        payload: { communityId, gameType: "nim", maxPlayers: 2 },
      });
    expect(res.status).toBe(403);
  });

  it("returns 403 when the community does not exist", async () => {
    const res = await supertest(app)
      .post("/api/lobby/create")
      .send({
        auth: auth0,
        payload: {
          communityId: "00000000-0000-0000-0000-000000000000",
          gameType: "nim",
          maxPlayers: 2,
        },
      });
    expect(res.status).toBe(403);
  });

  it("creates a lobby and returns the lobby info", async () => {
    const communityId = await getNimCommunityId();
    const res = await supertest(app)
      .post("/api/lobby/create")
      .send({
        auth: auth0,
        payload: { communityId, gameType: "nim", maxPlayers: 2 },
      });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("waiting");
    expect(res.body.gameType).toBe("nim");
    expect(res.body.maxPlayers).toBe(2);
    expect(res.body.communityId).toBe(communityId);
    expect(res.body.players).toHaveLength(1);
    expect(res.body.players[0].username).toBe("user0");
    expect(res.body.createdBy.username).toBe("user0");
    expect(res.body.lobbyId).toEqual(expect.anything());
    expect(res.body.gameId).toBeUndefined();
  });

  it("shows up in GET /api/lobby/list after creation", async () => {
    const communityId = await getNimCommunityId();
    await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    const listRes = await supertest(app).get("/api/lobby/list");
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
  });
});

describe("GET /api/lobby/:id", () => {
  it("returns 400 for a non-uuid id", async () => {
    const res = await supertest(app).get("/api/lobby/not-a-uuid");
    expect(res.status).toBe(400);
  });

  it("returns 404 for an unknown lobby id", async () => {
    const res = await supertest(app).get("/api/lobby/00000000-0000-0000-0000-000000000000");
    expect(res.status).toBe(404);
  });

  it("returns the lobby info for a valid id", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    const res = await supertest(app).get(`/api/lobby/${created.body.lobbyId}`);
    expect(res.status).toBe(200);
    expect(res.body.lobbyId).toBe(created.body.lobbyId);
  });
});

describe("POST /api/lobby/:id/join", () => {
  it("returns 400 for a non-UUID id", async () => {
    const res = await supertest(app).post("/api/lobby/not-a-uuid/join").send({ auth: auth0 });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a malformed body", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/join")
      .send({});
    expect(res.status).toBe(400);
  });

  it("returns 403 for bad auth", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/join")
      .send({ auth: authBad });
    expect(res.status).toBe(403);
  });

  it("returns 403 for a non-existent lobby", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/join")
      .send({ auth: auth0 });
    expect(res.status).toBe(403);
  });

  it("returns 403 for a lobby that has already started", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/start`).send({ auth: auth0 });
    // lobby is now in_progress — user2 tries to join
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/join`)
      .send({ auth: auth2 });
    expect(res.status).toBe(403);
  });

  it("returns 403 for a user not in the community", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    // user3 not in Nim Enthusiasts
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/join`)
      .send({ auth: auth3 });
    expect(res.status).toBe(403);
  });

  it("adds a community member to the lobby", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/join`)
      .send({ auth: auth1 });
    expect(res.status).toBe(200);
    expect(res.body.players).toHaveLength(2);
    expect((res.body.players as { username: string }[]).map((p) => p.username)).toContain("user1");
  });

  it("is idempotent if the user is already in the lobby", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    // join again — should not error or add a duplicate
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/join`)
      .send({ auth: auth1 });
    expect(res.status).toBe(200);
    expect(res.body.players).toHaveLength(2);
  });

  it("returns 403 when the lobby is full", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    // lobby now full (maxPlayers=2), user2 tries to join
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/join`)
      .send({ auth: auth2 });
    expect(res.status).toBe(403);
  });
});

describe("POST /api/lobby/:id/kick", () => {
  it("returns 400 for a non-UUID id", async () => {
    const res = await supertest(app)
      .post("/api/lobby/not-a-uuid/kick")
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(res.status).toBe(400);
  });

  it("returns 400 when the lobby has already started", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/start`).send({ auth: auth0 });
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a username that does not exist", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 3 } });
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ auth: auth0, payload: { username: "ghost" } });
    expect(res.status).toBe(400);
  });

  it("returns 400 when the target is not in the lobby", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 3 } });
    // user1 is in the community but didnt join the lobby
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a malformed request body", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 3 } });
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ bad: "data" });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("error");
  });

  it("returns 403 for invalid credentials", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 3 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ auth: authBad, payload: { username: "user1" } });
    expect(res.status).toBe(403);
  });

  it("returns 400 if caller is not the host", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 3 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth2 });
    // user1 is not the host, cant kick user2
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ auth: auth1, payload: { username: "user2" } });
    expect(res.status).toBe(400);
  });

  it("returns 400 for an unknown lobby id", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/kick")
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(res.status).toBe(400);
  });

  it("removes the target player from the lobby", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 3 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });

    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/kick`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(res.status).toBe(200);
    expect((res.body.players as { username: string }[]).map((p) => p.username)).not.toContain(
      "user1",
    );
  });
});

describe("POST /api/lobby/:id/start", () => {
  it("returns 400 for a non-UUID id", async () => {
    const res = await supertest(app).post("/api/lobby/not-a-uuid/start").send({ auth: auth0 });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a malformed body", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/start")
      .send({});
    expect(res.status).toBe(400);
  });

  it("returns 403 for bad auth", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/start")
      .send({ auth: authBad });
    expect(res.status).toBe(403);
  });

  it("returns 400 for a non-existent lobby", async () => {
    const res = await supertest(app)
      .post("/api/lobby/00000000-0000-0000-0000-000000000000/start")
      .send({ auth: auth0 });
    expect(res.status).toBe(400);
  });

  it("returns 400 with only one player (nim needs 2)", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/start`)
      .send({ auth: auth0 });
    expect(res.status).toBe(400);
  });

  describe("POST /api/lobby/:id/leave", () => {
    it("returns 400 for a non-UUID id", async () => {
      const res = await supertest(app).post("/api/lobby/not-a-uuid/leave").send({ auth: auth0 });
      expect(res.status).toBe(400);
    });

    it("returns 400 for a malformed body", async () => {
      const res = await supertest(app)
        .post("/api/lobby/00000000-0000-0000-0000-000000000000/leave")
        .send({});
      expect(res.status).toBe(400);
    });

    it("returns 403 for bad auth", async () => {
      const res = await supertest(app)
        .post("/api/lobby/00000000-0000-0000-0000-000000000000/leave")
        .send({ auth: authBad });
      expect(res.status).toBe(403);
    });

    it("returns 404 for a non-existent lobby", async () => {
      const res = await supertest(app)
        .post("/api/lobby/00000000-0000-0000-0000-000000000000/leave")
        .send({ auth: auth0 });
      expect(res.status).toBe(404);
    });

    it("removes the user from the lobby", async () => {
      const communityId = await getNimCommunityId();
      const created = await supertest(app)
        .post("/api/lobby/create")
        .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
      await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });

      const res = await supertest(app)
        .post(`/api/lobby/${created.body.lobbyId}/leave`)
        .send({ auth: auth1 });
      expect(res.status).toBe(200);
      expect(res.body.players).toHaveLength(1);
      expect((res.body.players as { username: string }[]).map((p) => p.username)).not.toContain(
        "user1",
      );
    });

    it("is idempotent if the user was never in the lobby", async () => {
      const communityId = await getNimCommunityId();
      const created = await supertest(app)
        .post("/api/lobby/create")
        .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });

      // user1 never joined, leaving should still return 200
      const res = await supertest(app)
        .post(`/api/lobby/${created.body.lobbyId}/leave`)
        .send({ auth: auth1 });
      expect(res.status).toBe(200);
      expect(res.body.players).toHaveLength(1);
    });

    it("returns 404 if the lobby has already started", async () => {
      const communityId = await getNimCommunityId();
      const created = await supertest(app)
        .post("/api/lobby/create")
        .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
      await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
      await supertest(app).post(`/api/lobby/${created.body.lobbyId}/start`).send({ auth: auth0 });

      const res = await supertest(app)
        .post(`/api/lobby/${created.body.lobbyId}/leave`)
        .send({ auth: auth0 });
      expect(res.status).toBe(404);
    });
  });

  it("starts the game and returns lobby with status in_progress and a gameId", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });

    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/start`)
      .send({ auth: auth0 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in_progress");
    expect(res.body.gameId).toEqual(expect.anything());
    expect(res.body.players).toHaveLength(2);
  });

  it("the created game is visible in GET /api/game/list after start", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    const startRes = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/start`)
      .send({ auth: auth0 });

    const gameRes = await supertest(app).get(`/api/game/${startRes.body.gameId}`);
    expect(gameRes.status).toBe(200);
    expect(gameRes.body.status).toBe("active");
  });

  it("returns 400 if the lobby is already started", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/start`).send({ auth: auth0 });

    // try to start again
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/start`)
      .send({ auth: auth0 });
    expect(res.status).toBe(400);
  });

  it("returns 400 if the requesting user is not in the lobby", async () => {
    const communityId = await getNimCommunityId();
    const created = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    await supertest(app).post(`/api/lobby/${created.body.lobbyId}/join`).send({ auth: auth1 });

    // user2 is in the community but not in this lobby
    const res = await supertest(app)
      .post(`/api/lobby/${created.body.lobbyId}/start`)
      .send({ auth: auth2 });
    expect(res.status).toBe(400);
  });
});
