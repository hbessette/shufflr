import { type GameInfo, withAuth, zGameKey, zGameMakeMovePayload } from "@shufflr/shared";
import { type RestAPI, type GameViewUpdates, type SocketAPI, type GameServer } from "../types.ts";
import {
  addBotsToGame,
  createGame,
  gameServices,
  getGameById,
  getGames,
  joinGame,
  rematchGame,
  removeBotsFromGame,
  runBotMoves,
  startGame,
  swapGameSeats,
  updateGame,
  viewGame,
} from "../services/game.service.ts";
import { addMoveLogToChat } from "../services/chat.service.ts";
import { z } from "zod";
import { logSocketError } from "./socket.controller.ts";
import { checkAuth, enforceAuth } from "../services/auth.service.ts";
import { GameRepo } from "../repository.ts";

/**
 * Handle POST requests to `/api/game/create` by creating a game. The game
 * starts with one player, the user who made the POST request.
 */
const zCreateGamePayload = z.object({
  gameKey: zGameKey,
  options: z.unknown().optional(),
});

export const postCreate: RestAPI<GameInfo> = async (req, res) => {
  const body = withAuth(zCreateGamePayload).safeParse(req.body);
  if (body.error) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  const { gameKey, options } = body.data.payload;
  const game = await createGame(user, gameKey, new Date(), false, options);
  res.send(game);
};

/**
 * Handle GET requests to `/api/game/:id`. Returns either 404 or a game info
 * object.
 */
export const getById: RestAPI<GameInfo, { id: string }> = async (req, res) => {
  const game = await getGameById(req.params.id);
  if (!game) {
    res.status(404).send({ error: "Game not found" });
    return;
  }

  res.send(game);
};

const zListQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(200).default(20),
  statuses: z.string().optional(),
  since: z.string().optional(),
  gameTypes: z.string().optional(),
  playerBuckets: z.string().optional(),
  player: z.string().optional(),
  createdBy: z.string().optional(),
});

function splitParam(val: string | undefined): string[] | undefined {
  return val ? val.split(",").filter(Boolean) : undefined;
}

/**
 * Handle GET requests to `/api/game/list` by returning a paginated page of
 * games, sorted in reverse chronological order by creation.
 */
export const getList: RestAPI<{ games: GameInfo[]; hasMore: boolean }> = async (req, res) => {
  const { page, limit, statuses, since, gameTypes, playerBuckets, player, createdBy } =
    zListQuery.parse(req.query);
  res.send(
    await getGames({
      page,
      limit,
      statuses: splitParam(statuses),
      since,
      gameTypes: splitParam(gameTypes),
      playerBuckets: splitParam(playerBuckets),
      player,
      createdBy,
    }),
  );
};

/**
 * Each active game player gets a dedicated room that sends messages
 * to just their socket connections. This function derives that room name from
 * the game id and the username.
 *
 * @param gameId - the game id, also the 'base' room name
 * @param userId - user id (not username!)
 * @returns a room name unique to that game id and user
 */
function userRoom(gameId: string, user: string) {
  return `${gameId}-${user}`;
}

/**
 * Handle the socket request sent by a user when they load to a game page. The
 * server's job is to respond with full information about the game's current
 * players and the appropriate view of the game's state. The server also needs
 * to register the user for future updates about the game's state.
 */
export const socketWatch: SocketAPI = (socket) => async (body) => {
  try {
    const { auth, payload: gameId } = withAuth(z.string()).parse(body);
    const user = await enforceAuth(auth);
    const { isPlayer, view, players } = await viewGame(gameId, user);
    const roomsToJoin = isPlayer ? [gameId, userRoom(gameId, user.userId)] : [gameId];
    await socket.join(roomsToJoin);
    socket.emit("gameWatched", { gameId, view, players });
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Broadcast view updates to appropriate users
 */
function sendViewUpdates(io: GameServer, gameId: string, updates: GameViewUpdates, isDone = false) {
  io.to(gameId).emit("gameStateUpdated", { ...updates.watchers, forPlayer: false, isDone });
  for (const { userId, view } of updates.players) {
    io.to(userRoom(gameId, userId)).emit("gameStateUpdated", { ...view, forPlayer: true, isDone });
  }
}

/**
 * Handle the socket request sent by a user when they try to join a game.
 */
export const socketJoinAsPlayer: SocketAPI = (socket, io) => async (body) => {
  try {
    const { auth, payload: gameId } = withAuth(z.string()).parse(body);
    const user = await enforceAuth(auth);
    const game = await joinGame(gameId, user);

    // Let everyone know the user joined (`io` instead of `socket` includes
    // the joiner)
    io.to(gameId).emit("gamePlayersUpdated", game.players);

    // This socket should receive user-specific updates for this game, if it
    // isn't already
    if (!socket.rooms.has(userRoom(gameId, user.userId))) {
      await socket.join(userRoom(gameId, user.userId));
    }

    // If the game is full, it starts automatically
    if (game.players.length === gameServices[game.type].maxPlayers) {
      sendViewUpdates(io, gameId, await startGame(gameId, user));
    }
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Run the bot auto-play loop after a state change, broadcasting each bot
 * move's view update and chat log.
 */
async function broadcastBotMoves(io: GameServer, gameId: string, chatId: string) {
  const botResults = await runBotMoves(gameId);
  for (const result of botResults) {
    sendViewUpdates(io, gameId, result.views, result.isDone);
    const botUser = { userId: result.botUserId, username: result.botUserId };
    const logPayload = await addMoveLogToChat(chatId, result.moveDescription, botUser, new Date());
    io.to(chatId).emit("chatMoveLog", logPayload);
  }
}

/**
 * Handle a request to add bot players to a game.
 */
export const socketAddBots: SocketAPI = (_socket, io) => async (body) => {
  try {
    const { auth, payload } = withAuth(
      z.object({ gameId: z.string(), count: z.number().int().min(1).max(10) }),
    ).parse(body);
    await enforceAuth(auth);
    const game = await addBotsToGame(payload.gameId, payload.count);
    io.to(payload.gameId).emit("gamePlayersUpdated", game.players);
  } catch (err) {
    logSocketError(_socket, err);
  }
};

/**
 * Handle a request to remove bot players from a game.
 */
export const socketRemoveBots: SocketAPI = (_socket, io) => async (body) => {
  try {
    const { auth, payload } = withAuth(
      z.object({ gameId: z.string(), count: z.number().int().min(1).max(10) }),
    ).parse(body);
    await enforceAuth(auth);
    const game = await removeBotsFromGame(payload.gameId, payload.count);
    io.to(payload.gameId).emit("gamePlayersUpdated", game.players);
  } catch (err) {
    logSocketError(_socket, err);
  }
};

/**
 * Handle a request to start the game.
 */
export const socketStart: SocketAPI = (socket, io) => async (body) => {
  try {
    const { auth, payload: gameId } = withAuth(z.string()).parse(body);
    const user = await enforceAuth(auth);
    sendViewUpdates(io, gameId, await startGame(gameId, user));

    const game = await GameRepo.find(gameId);
    if (game) await broadcastBotMoves(io, gameId, game.chat);
  } catch (err) {
    logSocketError(socket, err);
  }
};

/**
 * Handle a request to swap two players' seats before a game starts.
 * Only the game creator may do this.
 */
export const socketSwapSeats: SocketAPI = (_socket, io) => async (body) => {
  try {
    const { auth, payload } = withAuth(
      z.object({
        gameId: z.string(),
        indexA: z.number().int().min(0),
        indexB: z.number().int().min(0),
      }),
    ).parse(body);
    const user = await enforceAuth(auth);
    const game = await swapGameSeats(payload.gameId, user.userId, payload.indexA, payload.indexB);
    io.to(payload.gameId).emit("gamePlayersUpdated", game.players);
  } catch (err) {
    logSocketError(_socket, err);
  }
};

/**
 * Handle POST /api/game/:id/rematch — create a new game with the same type,
 * options, and player roster as the finished game, then notify all watchers.
 */
export const postRematch =
  (io: GameServer): RestAPI<GameInfo, { id: string }> =>
  async (req, res) => {
    const body = withAuth(z.object({})).safeParse(req.body);
    if (body.error) {
      res.status(400).send({ error: "Poorly-formed request" });
      return;
    }
    const user = await checkAuth(body.data.auth);
    if (!user) {
      res.status(403).send({ error: "Invalid credentials" });
      return;
    }
    try {
      const originalGameId = req.params.id;
      const game = await rematchGame(originalGameId, user);
      io.to(originalGameId).emit("gameRematched", { newGameId: game.gameId });
      res.send(game);
    } catch {
      res.status(400).send({ error: "Could not create rematch" });
    }
  };

/**
 * Handle a request to make a move in a game. After updating the game state,
 * this handler also generates a human-readable move description and broadcasts
 * it as a move log entry in the game's chat.
 */
export const socketMakeMove: SocketAPI = (socket, io) => async (body) => {
  try {
    const {
      auth,
      payload: { gameId, move },
    } = withAuth(zGameMakeMovePayload).parse(body);
    const user = await enforceAuth(auth);
    const { views, moveDescription, chatId, isDone } = await updateGame(gameId, user, move);
    sendViewUpdates(io, gameId, views, isDone);

    const now = new Date();
    const moveLogPayload = await addMoveLogToChat(chatId, moveDescription, user, now);
    io.to(chatId).emit("chatMoveLog", moveLogPayload);

    if (!isDone) {
      await broadcastBotMoves(io, gameId, chatId);
    }
  } catch (err) {
    logSocketError(socket, err);
  }
};
