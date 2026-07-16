import { type LobbyInfo, type CreateLobbyPayload } from "@shufflr/shared";
import { populateSafeUserInfo } from "./user.service.ts";
import { createGame, joinGame, startGame, gameServices } from "./game.service.ts";
import { getUserByUsername } from "./auth.service.ts";
import { type UserWithId } from "../types.ts";
import { LobbyRepo, CommunityRepo, UserRepo, GameRepo } from "../repository.ts";

/**
 * Builds the full lobby object from a record.
 *
 * @param lobbyId - Valid lobby id
 * @returns the expanded lobby info object
 */
async function populateLobbyInfo(lobbyId: string): Promise<LobbyInfo> {
  const lobby = await LobbyRepo.get(lobbyId);

  let { status } = lobby;
  // check if the underlying game has finished and sync our status
  if (lobby.status === "in_progress" && lobby.gameId) {
    const game = await GameRepo.find(lobby.gameId);
    if (game && game.done) {
      status = "finished";
      // save it so we dont re-check on every call
      await LobbyRepo.set(lobbyId, { ...lobby, status: "finished" });
    }
  }

  return {
    lobbyId,
    communityId: lobby.communityId,
    createdBy: await populateSafeUserInfo(lobby.createdBy),
    gameType: lobby.gameType,
    maxPlayers: lobby.maxPlayers,
    players: await Promise.all(lobby.playerIds.map(populateSafeUserInfo)),
    status,
    gameId: lobby.gameId,
    createdAt: new Date(lobby.createdAt),
    options: lobby.options,
  };
}

/**
 * Creates a new lobby in a community. The creator is auto added as
 * the first player. Returns null if the community doesn't exist or the user
 * is not a member.
 *
 * @param user - Authenticated user creating the lobby
 * @param payload - communityId, gameType, maxPlayers
 * @param createdAt - Creation timestamp
 * @returns the new lobby info, or null if community missing or user not a member
 */
export async function createLobby(
  user: UserWithId,
  payload: CreateLobbyPayload,
  createdAt: Date,
): Promise<LobbyInfo | null> {
  const community = await CommunityRepo.find(payload.communityId);
  if (!community) return null;
  if (!community.memberIds.includes(user.userId)) return null;

  const id = await LobbyRepo.add({
    communityId: payload.communityId,
    createdBy: user.userId,
    gameType: payload.gameType,
    maxPlayers: payload.maxPlayers,
    playerIds: [user.userId],
    status: "waiting",
    createdAt: createdAt.toISOString(),
    options: payload.options,
  });
  return populateLobbyInfo(id);
}

/**
 * Gets a single lobby from the database.
 *
 * @param lobbyId - Ostensible lobby id
 * @returns the lobby info, or null if not found
 */
export async function getLobbyById(lobbyId: string): Promise<LobbyInfo | null> {
  const lobby = await LobbyRepo.find(lobbyId);
  if (!lobby) return null;
  return populateLobbyInfo(lobbyId);
}

/**
 * Get a list of all lobbies, newest first.
 *
 * @returns list of all lobby info objects
 */
export async function getLobbies(): Promise<LobbyInfo[]> {
  const keys = await LobbyRepo.getAllKeys();
  const all = await Promise.all(keys.map(populateLobbyInfo));
  // TODO: maybe add communityId filter later
  return all.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/**
 * Adds a user to a lobby's player list. Returns null if the lobby doesn't
 * exist, the user is not a member of the lobby community, the lobby is
 * not in waiting status, or the lobby is already full. Returns current lobby
 * info if the user is already in it.
 *
 * @param lobbyId - lobby id
 * @param user - Authenticated user joining
 * @returns the updated lobby, or null on any failure condition
 */
export async function joinLobby(lobbyId: string, user: UserWithId): Promise<LobbyInfo | null> {
  const lobby = await LobbyRepo.find(lobbyId);
  if (!lobby) return null;

  // check community membership, null means not a member
  const community = await CommunityRepo.find(lobby.communityId);
  if (!community || !community.memberIds.includes(user.userId)) return null;

  // already in lobby is fine — check before full/status so it stays idempotent
  if (lobby.playerIds.includes(user.userId)) return populateLobbyInfo(lobbyId);

  if (lobby.status !== "waiting") return null;
  if (lobby.playerIds.length >= lobby.maxPlayers) return null;

  await LobbyRepo.set(lobbyId, { ...lobby, playerIds: [...lobby.playerIds, user.userId] });
  return populateLobbyInfo(lobbyId);
}

/**
 * Removes a user from a lobby's player list. Only works if the lobby is still
 * in thewaiting status, you can't leave once the game has started. Idempotent if
 * the user isn't in the lobby. Returns null if lobby not found or already started.
 *
 * @param lobbyId - lobby id
 * @param user - Authed user leaving
 * @returns the updated lobby, or null if not found or not in waiting status
 */
export async function leaveLobby(lobbyId: string, user: UserWithId): Promise<LobbyInfo | null> {
  const lobby = await LobbyRepo.find(lobbyId);
  if (!lobby) return null;
  if (lobby.status !== "waiting") return null;
  const newPlayers = lobby.playerIds.filter((id) => id !== user.userId);
  await LobbyRepo.set(lobbyId, { ...lobby, playerIds: newPlayers });
  return populateLobbyInfo(lobbyId);
}

/**
 * Removes a player from a waiting lobby. Caller must be the host.
 * Returns null if lobby not found, caller isn't host, lobby isn't waiting,
 * or target isn't in the lobby.
 *
 * @param lobbyId - lobby id
 * @param caller - authed user doing the kick (must be host)
 * @param targetUsername - username of the player to remove
 * @returns the updated lobby, or null on any failure
 */
export async function kickPlayer(
  lobbyId: string,
  caller: UserWithId,
  targetUsername: string,
): Promise<LobbyInfo | null> {
  const lobby = await LobbyRepo.find(lobbyId);
  if (!lobby) return null;
  if (lobby.status !== "waiting") return null;
  // only host can kick
  if (lobby.createdBy !== caller.userId) return null;

  const target = await getUserByUsername(targetUsername);
  if (!target) return null;
  if (!lobby.playerIds.includes(target.userId)) return null;

  const newPlayers = lobby.playerIds.filter((id) => id !== target.userId);
  await LobbyRepo.set(lobbyId, { ...lobby, playerIds: newPlayers });
  return populateLobbyInfo(lobbyId);
}

/**
 * Starts a lobby by creating a game with all current players and initializing
 * its state. The requesting user becomes the game creator. Returns null for
 * any precondition failure: lobby not found, not in waiting status, user not
 * in lobby, or not enough players for the game type. On success the lobby
 * status becomes in_progress and gameId is set.
 *
 * @param lobbyId - lobby id
 * @param user - Authenticated user starting the game
 * @returns the updated lobby with status=in_progress and gameId set, or null
 */
export async function startLobby(lobbyId: string, user: UserWithId): Promise<LobbyInfo | null> {
  const lobby = await LobbyRepo.find(lobbyId);
  if (!lobby) return null;
  if (lobby.status !== "waiting") return null;
  if (!lobby.playerIds.includes(user.userId)) return null;
  if (lobby.playerIds.length < gameServices[lobby.gameType].minPlayers) return null;

  // create a game with the user, then join all other lobby players
  const game = await createGame(user, lobby.gameType, new Date(), false, lobby.options);
  for (const playerId of lobby.playerIds) {
    if (playerId === user.userId) continue;
    const playerRecord = await UserRepo.get(playerId);
    await joinGame(game.gameId, { userId: playerId, username: playerRecord.username });
  }
  await startGame(game.gameId, user);

  await LobbyRepo.set(lobbyId, { ...lobby, status: "in_progress", gameId: game.gameId });
  return populateLobbyInfo(lobbyId);
}
