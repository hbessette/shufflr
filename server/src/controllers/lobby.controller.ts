import { type LobbyInfo, withAuth, zCreateLobbyPayload, zUserAuth } from "@shufflr/shared";
import { z } from "zod";
import { type RestAPI, type GameServer } from "../types.ts";
import { checkAuth } from "../services/auth.service.ts";
import {
  createLobby,
  getLobbyById,
  getLobbies,
  joinLobby,
  kickPlayer,
  leaveLobby,
  startLobby,
} from "../services/lobby.service.ts";

const zLobbyId = z.object({ id: z.string().uuid() });

/**
 * Handle GET requests to `/api/lobby/list`. Returns all lobbies.
 */
export const getList: RestAPI<LobbyInfo[]> = async (_req, res) => {
  res.send(await getLobbies());
};

/**
 * Handle GET requests to `/api/lobby/:id`. Returns 404 if not found.
 */
export const getById: RestAPI<LobbyInfo, { id: string }> = async (req, res) => {
  const params = zLobbyId.safeParse(req.params);
  if (!params.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const lobby = await getLobbyById(params.data.id);
  if (!lobby) {
    res.status(404).send({ error: "Lobby not found" });
    return;
  }
  res.send(lobby);
};

/**
 * Handle POST requests to `/api/lobby/create`. Returns 403 if the user is
 * not a member of the community.
 */
export const postCreate =
  (io: GameServer): RestAPI<LobbyInfo> =>
  async (req, res) => {
    const body = withAuth(zCreateLobbyPayload).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const lobby = await createLobby(user, body.data.payload, new Date());
    if (!lobby) {
      res.status(403).send({ error: "Not a member of this community" });
      return;
    }
    io.to(`community:${lobby.communityId}`).emit("lobbyUpdated", {
      communityId: lobby.communityId,
    });
    res.send(lobby);
  };

/**
 * Handle POST requests to `/api/lobby/:id/join`. Returns 403 if the user is
 * not a member of the lobby's community, or if the lobby is full or not
 * accepting players.
 */
export const postJoin =
  (io: GameServer): RestAPI<LobbyInfo, { id: string }> =>
  async (req, res) => {
    const params = zLobbyId.safeParse(req.params);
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

    const lobby = await joinLobby(params.data.id, user);
    if (!lobby) {
      res.status(403).send({ error: "Cannot join lobby" });
      return;
    }
    io.to(`community:${lobby.communityId}`).emit("lobbyUpdated", {
      communityId: lobby.communityId,
    });
    res.send(lobby);
  };

/**
 * Handle POST requests to `/api/lobby/:id/leave`. Returns 404 if the lobby
 * doesn't exist or has already started.
 */
export const postLeave =
  (io: GameServer): RestAPI<LobbyInfo, { id: string }> =>
  async (req, res) => {
    const params = zLobbyId.safeParse(req.params);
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

    const lobby = await leaveLobby(params.data.id, user);
    if (!lobby) {
      res.status(404).send({ error: "Lobby not found" });
      return;
    }
    io.to(`community:${lobby.communityId}`).emit("lobbyUpdated", {
      communityId: lobby.communityId,
    });
    res.send(lobby);
  };

/**
 * Handle POST requests to `/api/lobby/:id/kick`. Returns 400 if the lobby
 * doesn't exist, caller isn't the host, lobby isn't waiting, or target
 * isn't in the lobby.
 */
export const postKick =
  (io: GameServer): RestAPI<LobbyInfo, { id: string }> =>
  async (req, res) => {
    const params = zLobbyId.safeParse(req.params);
    if (!params.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const body = withAuth(z.object({ username: z.string() })).safeParse(req.body);
    if (!body.success) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }

    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }

    const lobby = await kickPlayer(params.data.id, user, body.data.payload.username);
    if (!lobby) {
      res.status(400).send({ error: "Could not kick player" });
      return;
    }
    io.to(`community:${lobby.communityId}`).emit("lobbyUpdated", {
      communityId: lobby.communityId,
    });
    res.send(lobby);
  };

/**
 * Handle POST requests to `/api/lobby/:id/start`. Returns 400 if the lobby
 * doesn't exist or pre conditions aren't met (user not in lobby, not enough
 * players, lobby already started).
 */
export const postStart =
  (io: GameServer): RestAPI<LobbyInfo, { id: string }> =>
  async (req, res) => {
    const params = zLobbyId.safeParse(req.params);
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

    const lobby = await startLobby(params.data.id, user);
    if (!lobby) {
      res.status(400).send({ error: "Could not start lobby" });
      return;
    }
    io.to(`community:${lobby.communityId}`).emit("lobbyUpdated", {
      communityId: lobby.communityId,
    });
    res.send(lobby);
  };
