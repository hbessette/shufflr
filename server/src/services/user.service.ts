import { type SafeUserInfo, type UserUpdateRequest } from "@shufflr/shared";
import { getUserByUsername, updateAuth } from "./auth.service.ts";
import { UserRepo } from "../repository.ts";

const disallowedUsernames = new Set(["login", "signup", "list"]);

const BOT_ID_PREFIX = "__bot__";

export function isBotUserId(userId: string): boolean {
  return userId.startsWith(BOT_ID_PREFIX);
}

export function makeBotUserId(index: number): string {
  return `${BOT_ID_PREFIX}${index}`;
}

/**
 * Retrieves a single user from the database.
 *
 * @param userId - Valid user id.
 * @returns the found user object (without the password).
 */
export async function populateSafeUserInfo(userId: string): Promise<SafeUserInfo> {
  if (isBotUserId(userId)) {
    const n = parseInt(userId.slice(BOT_ID_PREFIX.length), 10) + 1;
    return { username: `Bot ${n}`, display: `Bot ${n}`, createdAt: new Date(0) };
  }
  const record = await UserRepo.get(userId);
  return Promise.resolve({
    username: record.username,
    display: record.display,
    createdAt: new Date(record.createdAt),
  });
}

/**
 * Resolves a set of user IDs to SafeUserInfo in a single batch DB read.
 * Bot IDs are handled locally without a DB call.
 *
 * @param userIds - Deduplicated list of user IDs (real and/or bot)
 * @returns A Map from userId → SafeUserInfo
 */
export async function batchPopulateSafeUserInfo(
  userIds: string[],
): Promise<Map<string, SafeUserInfo>> {
  const result = new Map<string, SafeUserInfo>();
  const realIds = userIds.filter((id) => !isBotUserId(id));

  if (realIds.length > 0) {
    const records = await UserRepo.getMany(realIds);
    for (let i = 0; i < realIds.length; i++) {
      const r = records[i];
      result.set(realIds[i], {
        username: r.username,
        display: r.display,
        createdAt: new Date(r.createdAt),
      });
    }
  }

  for (const id of userIds) {
    if (isBotUserId(id)) {
      const n = parseInt(id.slice(BOT_ID_PREFIX.length), 10) + 1;
      result.set(id, { username: `Bot ${n}`, display: `Bot ${n}`, createdAt: new Date(0) });
    }
  }

  return result;
}

/**
 * Create and store a new user
 *
 * @param newUser - The user object to be saved, containing user details like username, password, etc.
 * @returns Resolves with the saved user object (without the password) or an error message.
 */
export async function createUser(
  username: string,
  password: string,
  createdAt: Date,
): Promise<SafeUserInfo | { error: string }> {
  if ((await getUserByUsername(username)) !== null) {
    return { error: "User already exists" };
  }
  if (disallowedUsernames.has(username)) {
    return { error: "That is not a permitted username" };
  }
  const id = await UserRepo.add({
    username,
    createdAt: createdAt.toISOString(),
    display: username,
  });
  await updateAuth(username, password, id);
  return Promise.resolve({
    username,
    createdAt,
    display: username,
  });
}

/**
 * Retrieves a list of usernames from the database
 *
 * @param usernames - A list of usernames
 * @returns the SafeUserInfo objects corresponding to those users
 * @throws if any of the usernames are not valid
 */
export async function getUsersByUsername(usernames: string[]): Promise<SafeUserInfo[]> {
  return Promise.all(
    usernames.map(async (username) => {
      const user = await getUserByUsername(username);
      if (user === null) {
        throw new Error(`No user ${username}`);
      }
      return populateSafeUserInfo(user.userId);
    }),
  );
}

/**
 * Updates user information in the database
 *
 * @param username - A valid username for the user to update
 * @param updates - An object that defines the fields to be updated and their new values
 * @returns the updated user object (without the password)
 * @throws if the username does not exist in the database
 */
export async function updateUser(
  username: string,
  { display, password }: UserUpdateRequest,
): Promise<SafeUserInfo> {
  const user = await getUserByUsername(username);
  if (!user) throw new Error(`No user ${username}`);
  if (password !== undefined) await updateAuth(username, password, user.userId);
  const newUser = await UserRepo.get(user.userId);
  if (display !== undefined) newUser.display = display;
  await UserRepo.set(user.userId, newUser);
  return populateSafeUserInfo(user.userId);
}
