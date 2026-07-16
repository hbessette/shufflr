import { describe, it, expect } from "vitest";
import supertest from "supertest";
import { app } from "../src/app.ts";

// full end-to-end community lifecycle — all steps in one it block because
// beforeEach resets the db, so shared let vars dont survive across it blocks

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };

describe("community full lifecycle flow", () => {
  it("runs the complete community flow from create to reject", async () => {
    // step 1: user0 creates a fresh community
    const createRes = await supertest(app)
      .post("/api/community/create")
      .send({ auth: auth0, payload: { name: "Flow Test Club", description: "for flow testing" } });
    expect(createRes.status).toBe(200);
    expect(createRes.body.owner.username).toBe("user0");
    expect(
      (createRes.body.members as { username: string }[]).some((m) => m.username === "user0"),
    ).toBe(true);
    const communityId = createRes.body.communityId as string;

    // step 2: user1 joins -> ends up in pending, not members
    const joinRes = await supertest(app)
      .post(`/api/community/${communityId}/join`)
      .send({ auth: auth1 });
    expect(joinRes.status).toBe(200);
    expect(
      (joinRes.body.pending as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(true);
    expect(
      (joinRes.body.members as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(false);

    // step 3: user0 accepts user1 -> user1 now in members
    const acceptRes = await supertest(app)
      .post(`/api/community/${communityId}/accept`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(acceptRes.status).toBe(200);
    expect(
      (acceptRes.body.members as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(true);
    expect(
      (acceptRes.body.pending as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(false);

    // step 4: user1 can post a message to the community chat
    const chatRes = await supertest(app)
      .post(`/api/community/${communityId}/chat`)
      .send({ auth: auth1, payload: { text: "hey everyone!" } });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.text).toBe("hey everyone!");
    expect(chatRes.body.createdBy.username).toBe("user1");

    // step 5: user0 creates a lobby in the community
    const lobbyRes = await supertest(app)
      .post("/api/lobby/create")
      .send({ auth: auth0, payload: { communityId, gameType: "nim", maxPlayers: 2 } });
    expect(lobbyRes.status).toBe(200);
    expect(lobbyRes.body.status).toBe("waiting");
    expect(lobbyRes.body.communityId).toBe(communityId);
    const lobbyId = lobbyRes.body.lobbyId as string;

    // step 6: user1 joins the lobby
    const lobbyJoinRes = await supertest(app)
      .post(`/api/lobby/${lobbyId}/join`)
      .send({ auth: auth1 });
    expect(lobbyJoinRes.status).toBe(200);
    expect(lobbyJoinRes.body.players).toHaveLength(2);
    expect((lobbyJoinRes.body.players as { username: string }[]).map((p) => p.username)).toContain(
      "user1",
    );

    // step 7: user0 starts the lobby -> returns a gameId
    const startRes = await supertest(app).post(`/api/lobby/${lobbyId}/start`).send({ auth: auth0 });
    expect(startRes.status).toBe(200);
    expect(startRes.body.status).toBe("in_progress");
    expect(startRes.body.gameId).toBeTruthy();
    const gameId = startRes.body.gameId as string;

    // step 8: the game exists and is active
    const gameRes = await supertest(app).get(`/api/game/${gameId}`);
    expect(gameRes.status).toBe(200);
    expect(gameRes.body.status).toBe("active");

    // step 9: user0 removes user1 -> user1 no longer in members
    const removeRes = await supertest(app)
      .post(`/api/community/${communityId}/remove`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(removeRes.status).toBe(200);
    expect(
      (removeRes.body.members as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(false);

    // step 10: user2 joins, user0 rejects -> user2 not in pending or members
    const join2Res = await supertest(app)
      .post(`/api/community/${communityId}/join`)
      .send({ auth: auth2 });
    expect(join2Res.status).toBe(200);
    expect(
      (join2Res.body.pending as { username: string }[]).some((m) => m.username === "user2"),
    ).toBe(true);

    const rejectRes = await supertest(app)
      .post(`/api/community/${communityId}/reject`)
      .send({ auth: auth0, payload: { username: "user2" } });
    expect(rejectRes.status).toBe(200);
    expect(
      (rejectRes.body.pending as { username: string }[]).some((m) => m.username === "user2"),
    ).toBe(false);
    expect(
      (rejectRes.body.members as { username: string }[]).some((m) => m.username === "user2"),
    ).toBe(false);
  });
});
