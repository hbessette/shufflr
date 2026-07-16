import {
  type CommunityInfo,
  type ChatInfo,
  type MessageInfo,
  type CreateCommunityPayload,
} from "@shufflr/shared";
import { populateSafeUserInfo } from "./user.service.ts";
import { createChat, getChatById, addMessageToChat } from "./chat.service.ts";
import { createMessage } from "./message.service.ts";
import { getUserByUsername } from "./auth.service.ts";
import { type UserWithId } from "../types.ts";
import { CommunityRepo } from "../repository.ts";

/**
 * Builds the full community object from a stored record.
 *
 * @param communityId - Valid community id
 * @returns the expanded community info object
 */
async function populateCommunityInfo(communityId: string): Promise<CommunityInfo> {
  const community = await CommunityRepo.get(communityId);
  return {
    communityId,
    chatId: community.chatId,
    name: community.name,
    description: community.description,
    owner: await populateSafeUserInfo(community.ownerId),
    members: await Promise.all(community.memberIds.map(populateSafeUserInfo)),
    pending: await Promise.all(community.pendingIds.map(populateSafeUserInfo)),
    createdAt: new Date(community.createdAt),
  };
}

/**
 * Creates a new community and its chat. The user who creates it becomes owner
 * and gets added as the first member.
 *
 * @param user - The user creating the community (becomes owner)
 * @param payload - Display name + description of the community
 * @param createdAt - Creation timestamp
 * @returns the new community's info object
 */
export async function createCommunity(
  user: UserWithId,
  { name, description }: CreateCommunityPayload,
  createdAt: Date,
): Promise<CommunityInfo> {
  // create the chat first so we have a chatId to store
  const chat = await createChat(createdAt);
  const id = await CommunityRepo.add({
    name,
    description,
    ownerId: user.userId,
    memberIds: [user.userId], // owner is automatically a member
    pendingIds: [],
    chatId: chat.chatId,
    createdAt: createdAt.toISOString(),
  });
  return populateCommunityInfo(id);
}

/**
 * Retrieves a single community from the database.
 *
 * @param possibleId - Ostensible community ID
 * @returns the community, or null if no community with that ID exists
 */
export async function getCommunityById(possibleId: string): Promise<CommunityInfo | null> {
  const community = await CommunityRepo.find(possibleId);
  if (!community) return null;
  return populateCommunityInfo(possibleId);
}

/**
 * Get a list of all communities.
 *
 * @returns a list of all community info objects
 */
export async function getCommunities(): Promise<CommunityInfo[]> {
  const keys = await CommunityRepo.getAllKeys();
  return Promise.all(keys.map(populateCommunityInfo));
}

/**
 * Add a user to a community's member list. Idempotent — if the user is
 * already a member, just returns the current community info.
 *
 * @param possibleId - Ostensible community ID
 * @param user - The user joining
 * @returns the updated community, or null if the community doesn't exist
 */
export async function joinCommunity(
  possibleId: string,
  user: UserWithId,
): Promise<CommunityInfo | null> {
  const community = await CommunityRepo.find(possibleId);
  if (!community) return null;
  // already a member or already pending — nothing to do
  if (community.memberIds.includes(user.userId)) return populateCommunityInfo(possibleId);
  if (community.pendingIds.includes(user.userId)) return populateCommunityInfo(possibleId);
  await CommunityRepo.set(possibleId, {
    ...community,
    pendingIds: [...community.pendingIds, user.userId],
  });
  return populateCommunityInfo(possibleId);
}

/**
 * Remove a user from a community's member list.
 *
 * @param possibleId - Ostensible community ID
 * @param user - The user leaving
 * @returns the updated community, or null if the community doesn't exist
 */
export async function leaveCommunity(
  possibleId: string,
  user: UserWithId,
): Promise<CommunityInfo | null> {
  const community = await CommunityRepo.find(possibleId);
  if (!community) return null;
  const newMembers = community.memberIds.filter((id) => id !== user.userId);
  await CommunityRepo.set(possibleId, { ...community, memberIds: newMembers });
  return populateCommunityInfo(possibleId);
}

/**
 * Gets the chat for a community.
 *
 * @param possibleId - community id
 * @returns the chat, or null if community doesnt exist
 */
export async function getCommunityChat(possibleId: string): Promise<ChatInfo | null> {
  const community = await CommunityRepo.find(possibleId);
  if (!community) return null;
  return getChatById(community.chatId);
}

/**
 * Returns the raw member user IDs for a community, or null if the community
 * doesn't exist.
 */
export async function getCommunityMemberIds(communityId: string): Promise<string[] | null> {
  const community = await CommunityRepo.find(communityId);
  return community ? community.memberIds : null;
}

/**
 * Returns the IDs of all stored communities.
 */
export async function getAllCommunityIds(): Promise<string[]> {
  return CommunityRepo.getAllKeys();
}

/**
 * Posts a message to a community's chat channel.
 *
 * @param possibleId - community id
 * @param user - who's sending it
 * @param text - the message content
 * @returns the saved message, or null if community not found
 */
export async function addMessageToCommunityChat(
  possibleId: string,
  user: UserWithId,
  text: string,
): Promise<MessageInfo | null> {
  const community = await CommunityRepo.find(possibleId);
  if (!community) return null;
  const message = await createMessage(user, text, new Date());
  await addMessageToChat(community.chatId, user, message.messageId);
  return message;
}

/**
 * Moves a user from pendingIds to memberIds. Only the owner can do this.
 *
 * @param communityId - the community to update
 * @param callerUser - must be the owner
 * @param targetUsername - username of the user to accept
 * @returns updated community, or null if not found / not authorized / user not found
 */
export async function acceptMember(
  communityId: string,
  callerUser: UserWithId,
  targetUsername: string,
): Promise<CommunityInfo | null> {
  const community = await CommunityRepo.find(communityId);
  if (!community) return null;
  if (community.ownerId !== callerUser.userId) return null;
  const target = await getUserByUsername(targetUsername);
  if (!target) return null;
  // remove from pending, add to members if not already there
  const newPending = community.pendingIds.filter((id) => id !== target.userId);
  const newMembers = community.memberIds.includes(target.userId)
    ? community.memberIds
    : [...community.memberIds, target.userId];
  await CommunityRepo.set(communityId, {
    ...community,
    pendingIds: newPending,
    memberIds: newMembers,
  });
  return populateCommunityInfo(communityId);
}

/**
 * Removes a user from pendingIds without adding them as a member.
 * Only the owner can do this.
 *
 * @param communityId - the community to update
 * @param callerUser - must be the owner
 * @param targetUsername - username of the user to reject
 * @returns updated community, or null if not found / not authorized / user not found
 */
export async function rejectMember(
  communityId: string,
  callerUser: UserWithId,
  targetUsername: string,
): Promise<CommunityInfo | null> {
  const community = await CommunityRepo.find(communityId);
  if (!community) return null;
  if (community.ownerId !== callerUser.userId) return null;
  const target = await getUserByUsername(targetUsername);
  if (!target) return null;
  const newPending = community.pendingIds.filter((id) => id !== target.userId);
  await CommunityRepo.set(communityId, { ...community, pendingIds: newPending });
  return populateCommunityInfo(communityId);
}

/**
 * Removes a user from memberIds. Only the owner can do this.
 *
 * @param communityId - the community to update
 * @param callerUser - must be the owner
 * @param targetUsername - username of the member to remove
 * @returns updated community, or null if not found / not authorized / user not found
 */
export async function removeMember(
  communityId: string,
  callerUser: UserWithId,
  targetUsername: string,
): Promise<CommunityInfo | null> {
  const community = await CommunityRepo.find(communityId);
  if (!community) return null;
  if (community.ownerId !== callerUser.userId) return null;
  const target = await getUserByUsername(targetUsername);
  if (!target) return null;
  const newMembers = community.memberIds.filter((id) => id !== target.userId);
  await CommunityRepo.set(communityId, { ...community, memberIds: newMembers });
  return populateCommunityInfo(communityId);
}
