import { withAuth, zGameKey, zJoinQueuePayload } from "@shufflr/shared";
import { type SocketAPI } from "../types.ts";
import { joinQueue, leaveQueue } from "../services/matchmaking.service.ts";
import { enforceAuth } from "../services/auth.service.ts";
import { logSocketError } from "./socket.controller.ts";

/**
 * Handle the socket event emitted when a player wants to enter the
 * matchmaking queue for a specific game type.
 *
 * Payload: WithAuth<JoinQueuePayload> gameKey and playerCount
 */
export const socketJoinQueue: SocketAPI = (socket) => async (body) => {
  try {
    const {
      auth,
      payload: { gameKey, playerCount },
    } = withAuth(zJoinQueuePayload).parse(body);
    const user = await enforceAuth(auth);
    await joinQueue(user, gameKey, socket.id, playerCount);
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Handle the socket event emitted when a player wants to leave the
 * matchmaking queue for a specific game type.
 *
 * Payload: WithAuth<GameKey>
 */
export const socketLeaveQueue: SocketAPI = (socket) => async (body) => {
  try {
    const { auth, payload: gameKey } = withAuth(zGameKey).parse(body);
    const user = await enforceAuth(auth);
    leaveQueue(user.userId, gameKey);
  } catch (err) {
    logSocketError(socket, err);
  }
};
