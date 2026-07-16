import { describe, expect, it } from "vitest";
import { createComment, populateCommentInfo } from "../../src/services/comment.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";
import { CommentRepo } from "../../src/repository.ts";

describe("populateCommentInfo()", () => {
  it("returns editedAt as undefined when the comment has not been edited", async () => {
    const user = (await getUserByUsername("user1"))!;
    const comment = await createComment(user, "Hello world", new Date("2026-01-01"));
    expect(comment.editedAt).toBeUndefined();
  });

  it("returns editedAt as a Date when the comment has been edited", async () => {
    const user = (await getUserByUsername("user1"))!;
    const comment = await createComment(user, "Original text", new Date("2026-01-01"));

    // Manually set editedAt on the underlying record
    const record = await CommentRepo.get(comment.commentId);
    await CommentRepo.set(comment.commentId, {
      ...record,
      editedAt: "2026-01-02T00:00:00.000Z",
    });

    const refreshed = await populateCommentInfo(comment.commentId);
    expect(refreshed.editedAt).toBeInstanceOf(Date);
    expect(refreshed.editedAt!.toISOString()).toBe("2026-01-02T00:00:00.000Z");
  });
});

describe("createComment()", () => {
  it("creates a comment with correct text and createdBy", async () => {
    const user = (await getUserByUsername("user1"))!;
    const now = new Date("2026-03-15T10:00:00Z");
    const comment = await createComment(user, "Test comment", now);

    expect(comment.text).toBe("Test comment");
    expect(comment.createdBy.username).toBe("user1");
    expect(comment.createdAt).toEqual(now);
    expect(comment.commentId).toBeDefined();
  });
});
