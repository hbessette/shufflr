import { describe, expect, it } from "vitest";
import supertest, { type Response } from "supertest";
import { app } from "../src/app.ts";
import { randomUUID } from "node:crypto";

let response: Response;

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const auth3 = { username: "user3", password: "pwd3333" };

// helper — grabs the first community from the list endpoint
async function getFirstCommunityId(): Promise<string> {
  const res = await supertest(app).get("/api/community/list");
  return res.body[0].communityId as string;
}

// helper — gets "Strategy Gamers": owned by user1, members: [user1], pendingIds: [user3]
async function getStrategyGamersId(): Promise<string> {
  const res = await supertest(app).get("/api/community/list");
  const community = (res.body as { name: string; communityId: string }[]).find(
    (c) => c.name === "Strategy Gamers",
  );
  // community is always found in seeded data
  return community!.communityId;
}

describe("GET /api/community/list", () => {
  it("should return all communities", async () => {
    response = await supertest(app).get("/api/community/list");
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(2);
  });

  it("should return communities with the right shape", async () => {
    response = await supertest(app).get("/api/community/list");
    expect(response.status).toBe(200);
    expect(response.body[0]).toStrictEqual({
      communityId: expect.anything(),
      chatId: expect.anything(),
      name: expect.any(String),
      description: expect.any(String),
      owner: {
        username: expect.any(String),
        display: expect.any(String),
        createdAt: expect.anything(),
      },
      members: expect.any(Array),
      pending: expect.any(Array),
      createdAt: expect.anything(),
    });
  });
});

describe("GET /api/community/:id", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app).get("/api/community/notauuid");
    expect(response.status).toBe(400);
  });

  it("should return 404 on an unknown community", async () => {
    response = await supertest(app).get(`/api/community/${randomUUID()}`);
    expect(response.status).toBe(404);
  });

  it("should return the community for a valid id", async () => {
    const id = await getFirstCommunityId();
    response = await supertest(app).get(`/api/community/${id}`);
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      communityId: id,
      chatId: expect.anything(),
      name: expect.any(String),
      description: expect.any(String),
      owner: {
        username: expect.any(String),
        display: expect.any(String),
        createdAt: expect.anything(),
      },
      members: expect.any(Array),
      pending: expect.any(Array),
      createdAt: expect.anything(),
    });
  });
});

describe("POST /api/community/create", () => {
  it("should return 400 on wrong body", async () => {
    response = await supertest(app).post("/api/community/create").send({ auth: auth0 });
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    response = await supertest(app)
      .post("/api/community/create")
      .send({
        auth: { ...auth0, password: "wrong" },
        payload: { name: "Test", description: "desc" },
      });
    expect(response.status).toBe(403);
  });

  it("should create a community and return it", async () => {
    response = await supertest(app)
      .post("/api/community/create")
      .send({ auth: auth0, payload: { name: "New Club", description: "a new club" } });
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      communityId: expect.anything(),
      chatId: expect.anything(),
      name: "New Club",
      description: "a new club",
      owner: {
        username: "user0",
        display: expect.any(String),
        createdAt: expect.anything(),
      },
      members: expect.any(Array),
      pending: expect.any(Array),
      createdAt: expect.anything(),
    });
  });

  it("should make the creator the owner and a member", async () => {
    response = await supertest(app)
      .post("/api/community/create")
      .send({ auth: auth0, payload: { name: "My Club", description: "just me" } });
    expect(response.status).toBe(200);
    expect(response.body.owner.username).toBe("user0");
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user0"),
    ).toBe(true);
  });

  it("should show up in the list after its created", async () => {
    await supertest(app)
      .post("/api/community/create")
      .send({ auth: auth1, payload: { name: "New One", description: "fresh" } });
    response = await supertest(app).get("/api/community/list");
    expect((response.body as { name: string }[]).some((c) => c.name === "New One")).toBe(true);
  });
});

describe("POST /api/community/:id/join", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app).post("/api/community/notauuid/join").send({ auth: auth3 });
    expect(response.status).toBe(400);
  });

  it("should return 400 on bad formed body", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/join`).send({});
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/join`)
      .send({ auth: { ...auth3, password: "wrong" } });
    expect(response.status).toBe(403);
  });

  it("should return 404 on unknown community", async () => {
    response = await supertest(app)
      .post(`/api/community/${randomUUID()}/join`)
      .send({ auth: auth3 });
    expect(response.status).toBe(404);
  });

  it("should add the user to pending (not members) on success", async () => {
    const id = await getStrategyGamersId();
    // user3 is already seeded as pending, so joining again is idempotent
    response = await supertest(app).post(`/api/community/${id}/join`).send({ auth: auth3 });
    expect(response.status).toBe(200);
    expect(
      (response.body.pending as { username: string }[]).some((m) => m.username === "user3"),
    ).toBe(true);
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user3"),
    ).toBe(false);
  });

  it("should not duplicate if user joins again while still pending", async () => {
    const id = await getStrategyGamersId();
    await supertest(app).post(`/api/community/${id}/join`).send({ auth: auth3 });
    response = await supertest(app).post(`/api/community/${id}/join`).send({ auth: auth3 });
    expect(response.status).toBe(200);
    const count = (response.body.pending as { username: string }[]).filter(
      (m) => m.username === "user3",
    ).length;
    expect(count).toBe(1);
  });

  it("should return 200 and not duplicate if user is already a member", async () => {
    // user0 is already in Nim Enthusiasts — joining again should be idempotent
    const id = await getNimEnthusiastsId();
    response = await supertest(app).post(`/api/community/${id}/join`).send({ auth: auth0 });
    expect(response.status).toBe(200);
    const count = (response.body.members as { username: string }[]).filter(
      (m) => m.username === "user0",
    ).length;
    expect(count).toBe(1);
  });
});

describe("POST /api/community/:id/leave", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app).post("/api/community/notauuid/leave").send({ auth: auth1 });
    expect(response.status).toBe(400);
  });

  it("should return 400 on bad fomred body", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/leave`).send({});
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/leave`)
      .send({ auth: { ...auth1, password: "wrong" } });
    expect(response.status).toBe(403);
  });

  it("should return 404 on unknown community", async () => {
    response = await supertest(app)
      .post(`/api/community/${randomUUID()}/leave`)
      .send({ auth: auth1 });
    expect(response.status).toBe(404);
  });

  it("should remove the user from members on success", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/leave`).send({ auth: auth1 });
    expect(response.status).toBe(200);
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(false);
  });

  it("should let a non-member leave silently", async () => {
    // user3 is not in strategy gamers, leaving should still 200
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/leave`).send({ auth: auth3 });
    expect(response.status).toBe(200);
  });

  it("should let the owner leave — stays as owner but not a member", async () => {
    // owner leaving doesnt change ownerId, just removes them from memberIds
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/leave`).send({ auth: auth1 });
    expect(response.status).toBe(200);
    expect(response.body.owner.username).toBe("user1");
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(false);
  });
});

describe("GET /api/community/:id/chat", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app).get("/api/community/notauuid/chat");
    expect(response.status).toBe(400);
  });

  it("should return 404 on an unknown community", async () => {
    response = await supertest(app).get(`/api/community/${randomUUID()}/chat`);
    expect(response.status).toBe(404);
  });

  it("should return an empty chat for a fresh community", async () => {
    const id = await getFirstCommunityId();
    response = await supertest(app).get(`/api/community/${id}/chat`);
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      chatId: expect.anything(),
      messages: [],
      moveLog: [],
      createdAt: expect.anything(),
    });
  });

  it("should include chatId in the community list response", async () => {
    const res = await supertest(app).get("/api/community/list");
    expect(res.status).toBe(200);
    expect(res.body[0].chatId).toBeTruthy();
  });
});

describe("POST /api/community/:id/chat", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app)
      .post("/api/community/notauuid/chat")
      .send({ auth: auth0, payload: { text: "hi" } });
    expect(response.status).toBe(400);
  });

  it("should return 400 on ill-formed payload", async () => {
    const id = await getFirstCommunityId();
    response = await supertest(app).post(`/api/community/${id}/chat`).send({ auth: auth0 });
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    const id = await getFirstCommunityId();
    response = await supertest(app)
      .post(`/api/community/${id}/chat`)
      .send({ auth: { ...auth0, password: "wrong" }, payload: { text: "hi" } });
    expect(response.status).toBe(403);
  });

  it("should return 404 on an unknown community", async () => {
    response = await supertest(app)
      .post(`/api/community/${randomUUID()}/chat`)
      .send({ auth: auth0, payload: { text: "hello" } });
    expect(response.status).toBe(404);
  });

  it("should return the new message on success", async () => {
    const id = await getFirstCommunityId();
    response = await supertest(app)
      .post(`/api/community/${id}/chat`)
      .send({ auth: auth0, payload: { text: "hello community!" } });
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      messageId: expect.anything(),
      text: "hello community!",
      createdAt: expect.anything(),
      createdBy: {
        username: "user0",
        display: expect.any(String),
        createdAt: expect.anything(),
      },
    });
  });

  it("should persist the message in the chat", async () => {
    const id = await getFirstCommunityId();
    await supertest(app)
      .post(`/api/community/${id}/chat`)
      .send({ auth: auth1, payload: { text: "persisted msg" } });
    response = await supertest(app).get(`/api/community/${id}/chat`);
    expect(response.status).toBe(200);
    expect(response.body.messages).toHaveLength(1);
    expect(response.body.messages[0].text).toBe("persisted msg");
  });

  it("should append multiple messages in order", async () => {
    const id = await getFirstCommunityId();
    await supertest(app)
      .post(`/api/community/${id}/chat`)
      .send({ auth: auth0, payload: { text: "first" } });
    await supertest(app)
      .post(`/api/community/${id}/chat`)
      .send({ auth: auth1, payload: { text: "second" } });
    response = await supertest(app).get(`/api/community/${id}/chat`);
    expect(response.status).toBe(200);
    expect(response.body.messages).toHaveLength(2);
    expect(response.body.messages[0].text).toBe("first");
    expect(response.body.messages[1].text).toBe("second");
  });
});

// helper — gets "Nim Enthusiasts": owned by user0, members: [user0, user1, user2]
async function getNimEnthusiastsId(): Promise<string> {
  const res = await supertest(app).get("/api/community/list");
  const community = (res.body as { name: string; communityId: string }[]).find(
    (c) => c.name === "Nim Enthusiasts",
  );
  return community!.communityId;
}

describe("POST /api/community/:id/accept", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app)
      .post("/api/community/notauuid/accept")
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(400);
  });

  it("should return 400 on malformed body", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/accept`).send({ auth: auth1 });
    expect(response.status).toBe(400);
  });

  it("should return 403 on bad credentials", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/accept`)
      .send({ auth: { ...auth1, password: "wrong" }, payload: { username: "user3" } });
    expect(response.status).toBe(403);
  });

  it("should return 403 when caller is not owner", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/accept`)
      .send({ auth: auth3, payload: { username: "user3" } });
    expect(response.status).toBe(403);
  });

  it("should return 403 on unknown community id", async () => {
    response = await supertest(app)
      .post(`/api/community/${randomUUID()}/accept`)
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(403);
  });

  it("should accept a pending user — they appear in members, not pending", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/accept`)
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(200);
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user3"),
    ).toBe(true);
    expect(
      (response.body.pending as { username: string }[]).some((m) => m.username === "user3"),
    ).toBe(false);
  });

  it("should return 403 if target username does not exist", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/accept`)
      .send({ auth: auth1, payload: { username: "ghost" } });
    expect(response.status).toBe(403);
  });

  it("should not duplicate a user who is already a member", async () => {
    const id = await getStrategyGamersId();
    // accept user3 once (pending → member)
    await supertest(app)
      .post(`/api/community/${id}/accept`)
      .send({ auth: auth1, payload: { username: "user3" } });
    // accept again — user3 is now in members, ternary true-branch keeps them without duplicating
    response = await supertest(app)
      .post(`/api/community/${id}/accept`)
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(200);
    const count = (response.body.members as { username: string }[]).filter(
      (m) => m.username === "user3",
    ).length;
    expect(count).toBe(1);
  });
});

describe("POST /api/community/:id/reject", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app)
      .post("/api/community/notauuid/reject")
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(400);
  });

  it("should return 400 on malformed body", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app).post(`/api/community/${id}/reject`).send({ auth: auth1 });
    expect(response.status).toBe(400);
  });

  it("should return 403 on bad credentials", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/reject`)
      .send({ auth: { ...auth1, password: "wrong" }, payload: { username: "user3" } });
    expect(response.status).toBe(403);
  });

  it("should return 403 when caller is not owner", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/reject`)
      .send({ auth: auth3, payload: { username: "user3" } });
    expect(response.status).toBe(403);
  });

  it("should return 403 on unknown community id", async () => {
    response = await supertest(app)
      .post(`/api/community/${randomUUID()}/reject`)
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(403);
  });

  it("should reject a pending user — they are not in members or pending", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/reject`)
      .send({ auth: auth1, payload: { username: "user3" } });
    expect(response.status).toBe(200);
    expect(
      (response.body.pending as { username: string }[]).some((m) => m.username === "user3"),
    ).toBe(false);
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user3"),
    ).toBe(false);
  });

  it("should return 403 if target username does not exist", async () => {
    const id = await getStrategyGamersId();
    response = await supertest(app)
      .post(`/api/community/${id}/reject`)
      .send({ auth: auth1, payload: { username: "ghost" } });
    expect(response.status).toBe(403);
  });
});

describe("POST /api/community/:id/remove", () => {
  it("should return 400 on a non-uuid id", async () => {
    response = await supertest(app)
      .post("/api/community/notauuid/remove")
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(response.status).toBe(400);
  });

  it("should return 400 on malformed body", async () => {
    const id = await getNimEnthusiastsId();
    response = await supertest(app).post(`/api/community/${id}/remove`).send({ auth: auth0 });
    expect(response.status).toBe(400);
  });

  it("should return 403 on bad credentials", async () => {
    const id = await getNimEnthusiastsId();
    response = await supertest(app)
      .post(`/api/community/${id}/remove`)
      .send({ auth: { ...auth0, password: "wrong" }, payload: { username: "user1" } });
    expect(response.status).toBe(403);
  });

  it("should return 403 when caller is not owner", async () => {
    const id = await getNimEnthusiastsId();
    // auth3 is not the owner of Nim Enthusiasts
    response = await supertest(app)
      .post(`/api/community/${id}/remove`)
      .send({ auth: auth3, payload: { username: "user1" } });
    expect(response.status).toBe(403);
  });

  it("should return 403 on unknown community id", async () => {
    response = await supertest(app)
      .post(`/api/community/${randomUUID()}/remove`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(response.status).toBe(403);
  });

  it("should remove a member — they no longer appear in members", async () => {
    const id = await getNimEnthusiastsId();
    response = await supertest(app)
      .post(`/api/community/${id}/remove`)
      .send({ auth: auth0, payload: { username: "user1" } });
    expect(response.status).toBe(200);
    expect(
      (response.body.members as { username: string }[]).some((m) => m.username === "user1"),
    ).toBe(false);
  });

  it("should return 403 if target username does not exist", async () => {
    const id = await getNimEnthusiastsId();
    response = await supertest(app)
      .post(`/api/community/${id}/remove`)
      .send({ auth: auth0, payload: { username: "ghost" } });
    expect(response.status).toBe(403);
  });
});
