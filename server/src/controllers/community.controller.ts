import {
  type CommunityInfo,
  type ChatInfo,
  type MessageInfo,
  withAuth,
  zCreateCommunityPayload,
  zUserAuth,
} from "@shufflr/shared";
import { z } from "zod";
import { type RestAPI, type GameServer } from "../types.ts";
import { checkAuth } from "../services/auth.service.ts";
import {
  createCommunity,
  getCommunities,
  getCommunityById,
  joinCommunity,
  leaveCommunity,
  getCommunityChat,
  addMessageToCommunityChat,
  acceptMember,
  rejectMember,
  removeMember,
} from "../services/community.service.ts";

const zCommunityId = z.object({ id: z.string().uuid() });
const zChatMessagePayload = z.object({ text: z.string() });
const zMemberTargetPayload = z.object({ username: z.string() });

/**
 * Handle GET requests to `/api/community/list`. Returns all communities.
 */
export const getList: RestAPI<CommunityInfo[]> = async (req, res) => {
  res.send(await getCommunities());
};

/**
 * Handle GET requests to `/api/community/:id`. Returns either 404 or a
 * community info object.
 */
export const getById: RestAPI<CommunityInfo, { id: string }> = async (req, res) => {
  const params = zCommunityId.safeParse(req.params);
  if (!params.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const community = await getCommunityById(params.data.id);
  if (!community) {
    res.status(404).send({ error: "Community not found" });
    return;
  }
  res.send(community);
};

/**
 * Handle POST requests to `/api/community/create` that create a new community.
 */
export const postCreate =
  (io: GameServer): RestAPI<CommunityInfo> =>
  async (req, res) => {
    const body = withAuth(zCreateCommunityPayload).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const community = await createCommunity(user, body.data.payload, new Date());
    // broadcast so anyone on the community list page sees the new one
    io.emit("communityUpdated", { communityId: community.communityId });
    res.send(community);
  };

/**
 * Handle POST requests to `/api/community/:id/join` that add the authenticated
 * user as a pending member of the community.
 */
export const postJoin =
  (io: GameServer): RestAPI<CommunityInfo, { id: string }> =>
  async (req, res) => {
    const params = zCommunityId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const body = z.object({ auth: zUserAuth }).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const community = await joinCommunity(params.data.id, user);
    if (!community) {
      res.status(404).send({ error: "Community not found" });
      return;
    }

    io.to(`community:${params.data.id}`).emit("communityUpdated", {
      communityId: params.data.id,
    });
    res.send(community);
  };

/**
 * Handle POST requests to `/api/community/:id/leave` that remove the
 * authenticated user from the community's member list.
 */
export const postLeave =
  (io: GameServer): RestAPI<CommunityInfo, { id: string }> =>
  async (req, res) => {
    const params = zCommunityId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const body = z.object({ auth: zUserAuth }).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const community = await leaveCommunity(params.data.id, user);
    if (!community) {
      res.status(404).send({ error: "Community not found" });
      return;
    }

    io.to(`community:${params.data.id}`).emit("communityUpdated", {
      communityId: params.data.id,
    });
    res.send(community);
  };

/**
 * Handle GET requests to `/api/community/:id/chat`. Returns the full chat
 * for the community with all messages expanded.
 */
export const getChat: RestAPI<ChatInfo, { id: string }> = async (req, res) => {
  const params = zCommunityId.safeParse(req.params);
  if (!params.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const chat = await getCommunityChat(params.data.id);
  if (!chat) {
    res.status(404).send({ error: "Community not found" });
    return;
  }
  res.send(chat);
};

/**
 * Handle POST requests to `/api/community/:id/chat` that add a message to
 * the community's chat. Returns the new message.
 */
export const postChat: RestAPI<MessageInfo, { id: string }> = async (req, res) => {
  const params = zCommunityId.safeParse(req.params);
  if (!params.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const body = withAuth(zChatMessagePayload).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  const message = await addMessageToCommunityChat(params.data.id, user, body.data.payload.text);
  if (!message) {
    res.status(404).send({ error: "Community not found" });
    return;
  }
  res.send(message);
};

/**
 * Handle POST requests to `/api/community/:id/accept`.
 * Owner accepts a pending member — moves them from pendingIds to memberIds.
 */
export const postAccept =
  (io: GameServer): RestAPI<CommunityInfo, { id: string }> =>
  async (req, res) => {
    const params = zCommunityId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const body = withAuth(zMemberTargetPayload).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const community = await acceptMember(params.data.id, user, body.data.payload.username);
    if (!community) {
      res.status(403).send({ error: "Not authorized or community not found" });
      return;
    }

    // broadcast to all — the accepted user isnt in the room yet so they need this
    io.emit("communityUpdated", { communityId: params.data.id });
    res.send(community);
  };

/**
 * Handle POST requests to `/api/community/:id/reject`.
 * Owner rejects a pending member — removes them from pendingIds.
 */
export const postReject =
  (io: GameServer): RestAPI<CommunityInfo, { id: string }> =>
  async (req, res) => {
    const params = zCommunityId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const body = withAuth(zMemberTargetPayload).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const community = await rejectMember(params.data.id, user, body.data.payload.username);
    if (!community) {
      res.status(403).send({ error: "Not authorized or community not found" });
      return;
    }

    // broadcast to all — rejected user isnt in the room so they wont get a room event
    io.emit("communityUpdated", { communityId: params.data.id });
    res.send(community);
  };

/**
 * Handle GET requests to `/api/community/:id/online`.
 * Returns a list of usernames currently watching this community via socket.
 */
export const getOnlineMembers =
  (io: GameServer): RestAPI<string[], { id: string }> =>
  async (req, res) => {
    const params = zCommunityId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }
    const sockets = await io.in(`community:${params.data.id}`).fetchSockets();
    const usernames = sockets
      .map((s) => (s.data as { username?: string }).username)
      .filter((u): u is string => !!u);
    res.send(usernames);
  };

/**
 * Handle POST requests to `/api/community/:id/remove`.
 * Owner removes an existing member from the community.
 */
export const postRemove =
  (io: GameServer): RestAPI<CommunityInfo, { id: string }> =>
  async (req, res) => {
    const params = zCommunityId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const body = withAuth(zMemberTargetPayload).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const community = await removeMember(params.data.id, user, body.data.payload.username);
    if (!community) {
      res.status(403).send({ error: "Not authorized or community not found" });
      return;
    }

    io.to(`community:${params.data.id}`).emit("communityUpdated", {
      communityId: params.data.id,
    });
    res.send(community);
  };
