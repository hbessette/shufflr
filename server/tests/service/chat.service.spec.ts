import { describe, expect, it } from "vitest";
import {
  createChat,
  getChatById,
  forceChatById,
  addMessageToChat,
  addMoveLogToChat,
  getMoveLog,
} from "../../src/services/chat.service.ts";
import { createMessage } from "../../src/services/message.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";

describe("createChat()", () => {
  it("creates a chat with empty messages and moveLog", async () => {
    const chat = await createChat(new Date("2026-01-01"));
    expect(chat.chatId).toBeDefined();
    expect(chat.messages).toHaveLength(0);
    expect(chat.moveLog).toHaveLength(0);
  });
});

describe("getChatById()", () => {
  it("returns null for an unknown chat id", async () => {
    const result = await getChatById("nonexistent-chat-id");
    expect(result).toBeNull();
  });

  it("returns the chat for a valid id", async () => {
    const chat = await createChat(new Date("2026-01-01"));
    const found = await getChatById(chat.chatId);
    expect(found).not.toBeNull();
    expect(found!.chatId).toBe(chat.chatId);
  });
});

describe("forceChatById()", () => {
  it("throws for an invalid chat id", async () => {
    const user = (await getUserByUsername("user1"))!;
    await expect(forceChatById("nonexistent-chat-id", user)).rejects.toThrow(
      "accessed invalid chat id",
    );
  });

  it("returns the chat for a valid id", async () => {
    const user = (await getUserByUsername("user1"))!;
    const chat = await createChat(new Date("2026-01-01"));
    const found = await forceChatById(chat.chatId, user);
    expect(found.chatId).toBe(chat.chatId);
  });
});

describe("addMessageToChat()", () => {
  it("throws for an invalid chat id", async () => {
    const user = (await getUserByUsername("user1"))!;
    await expect(addMessageToChat("nonexistent-chat-id", user, "msg-1")).rejects.toThrow(
      "sent to invalid chat id",
    );
  });

  it("adds a message to a valid chat", async () => {
    const user = (await getUserByUsername("user1"))!;
    const chat = await createChat(new Date("2026-01-01"));
    const msg = await createMessage(user, "Hello!", new Date());
    const updated = await addMessageToChat(chat.chatId, user, msg.messageId);
    expect(updated.messages).toHaveLength(1);
  });
});

describe("addMoveLogToChat()", () => {
  it("adds a move log entry and returns the payload", async () => {
    const user = (await getUserByUsername("user1"))!;
    const chat = await createChat(new Date("2026-01-01"));
    const now = new Date("2026-01-01T12:00:00Z");

    const payload = await addMoveLogToChat(chat.chatId, " took one token", user, now);

    expect(payload.chatId).toBe(chat.chatId);
    expect(payload.moveDescription).toBe(" took one token");
    expect(payload.user.username).toBe("user1");
    expect(payload.createdAt).toEqual(now);
  });

  it("throws for an invalid chat id", async () => {
    const user = (await getUserByUsername("user1"))!;
    await expect(addMoveLogToChat("nonexistent-id", "desc", user, new Date())).rejects.toThrow(
      "move log added to invalid chat id",
    );
  });

  it("persists move log so getChatById includes it", async () => {
    const user = (await getUserByUsername("user1"))!;
    const chat = await createChat(new Date("2026-01-01"));
    await addMoveLogToChat(chat.chatId, " played a card", user, new Date());

    const refreshed = await getChatById(chat.chatId);
    expect(refreshed!.moveLog).toHaveLength(1);
    expect(refreshed!.moveLog[0].moveDescription).toBe(" played a card");
  });
});

describe("getMoveLog()", () => {
  it("returns empty array for an unknown chat id", async () => {
    const result = await getMoveLog("nonexistent-chat-id");
    expect(result).toEqual([]);
  });

  it("returns move log entries for a valid chat", async () => {
    const user = (await getUserByUsername("user1"))!;
    const chat = await createChat(new Date("2026-01-01"));
    await addMoveLogToChat(chat.chatId, " took two tokens", user, new Date());
    await addMoveLogToChat(chat.chatId, " took three tokens", user, new Date());

    const log = await getMoveLog(chat.chatId);
    expect(log).toHaveLength(2);
    expect(log[0].moveDescription).toBe(" took two tokens");
    expect(log[1].moveDescription).toBe(" took three tokens");
  });
});
