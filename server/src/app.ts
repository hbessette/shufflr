/* eslint no-console: "off" */

import express, { Router } from "express";
import { Server } from "socket.io";
import { z } from "zod";
import * as http from "node:http";
import { withAuth } from "@shufflr/shared";
import * as chat from "./controllers/chat.controller.ts";
import * as community from "./controllers/community.controller.ts";
import { enforceAuth } from "./services/auth.service.ts";
import { logSocketError } from "./controllers/socket.controller.ts";
import * as lobby from "./controllers/lobby.controller.ts";
import * as game from "./controllers/game.controller.ts";
import * as matchmaking from "./controllers/matchmaking.controller.ts";
import * as leaderboard from "./controllers/leaderboard.controller.ts";
import * as playerStats from "./controllers/playerStats.controller.ts";
import * as user from "./controllers/user.controller.ts";
import * as thread from "./controllers/thread.controller.ts";
import { type GameServer } from "./types.ts";
import { removeFromAllQueues, startMatchmakingLoop } from "./services/matchmaking.service.ts";

export const app = express();
export const httpServer = http.createServer(app);
const io: GameServer = new Server(httpServer);

app.use(express.json());

app.use(
  "/api",
  Router()
    .use(
      "/community",
      express
        .Router() //
        .post("/create", community.postCreate(io))
        .get("/list", community.getList)
        .get("/:id", community.getById)
        .post("/:id/join", community.postJoin(io))
        .post("/:id/leave", community.postLeave(io))
        .post("/:id/accept", community.postAccept(io))
        .post("/:id/reject", community.postReject(io))
        .post("/:id/remove", community.postRemove(io))
        .get("/:id/chat", community.getChat)
        .post("/:id/chat", community.postChat)
        .get("/:id/online", community.getOnlineMembers(io)),
    )
    .use(
      "/lobby",
      express
        .Router() //
        .post("/create", lobby.postCreate(io))
        .get("/list", lobby.getList)
        .get("/:id", lobby.getById)
        .post("/:id/join", lobby.postJoin(io))
        .post("/:id/leave", lobby.postLeave(io))
        .post("/:id/kick", lobby.postKick(io))
        .post("/:id/start", lobby.postStart(io)),
    )
    .use(
      "/game",
      express
        .Router() //
        .post("/create", game.postCreate)
        .get("/list", game.getList)
        .get("/:id", game.getById)
        .post("/:id/rematch", game.postRematch(io)),
    )
    .use(
      "/thread",
      express
        .Router() //
        .post("/create", thread.postCreate)
        .get("/list", thread.getList)
        .get("/:id", thread.getById)
        .post("/:id/comment", thread.postByIdComment),
    )
    .use(
      "/leaderboard",
      express
        .Router() //
        .get("/", leaderboard.getLeaderboard)
        .get("/community/:id", leaderboard.getCommunityLeaderboard),
    )
    .use(
      "/stats",
      express
        .Router() //
        .get("/:username/achievements", playerStats.getAchievements)
        .get("/:username/games", playerStats.getGameList)
        .post("/:username/privacy", playerStats.postTogglePrivacy)
        .get("/:username/:gameKey/elo-history", playerStats.getEloHistoryForGame)
        .post("/:username/:gameKey/time-played", playerStats.postTimePlayed)
        .get("/:username/:gameKey", playerStats.getGameStats)
        .get("/:username", playerStats.getAggregateStats),
    )
    .use(
      "/user",
      Router() // Any concrete routes here should be disallowed as usernames
        .post("/list", user.postList)
        .post("/login", user.postLogin)
        .post("/signup", user.postSignup)
        .post("/:username", user.postByUsername)
        .get("/:username", user.getByUsername),
    ),
);

startMatchmakingLoop(io);

io.on("connection", (socket) => {
  const socketId = socket.id;
  console.log(`CONN [${socketId}] connected`);

  socket.on("disconnect", () => {
    console.log(`CONN [${socketId}] disconnected`);
    removeFromAllQueues(socketId);
  });

  socket.on("chatJoin", chat.socketJoin(socket, io));
  socket.on("chatLeave", chat.socketLeave(socket, io));
  socket.on("chatSendMessage", chat.socketSendMessage(socket, io));

  socket.on("gameAddBots", game.socketAddBots(socket, io));
  socket.on("gameRemoveBots", game.socketRemoveBots(socket, io));
  socket.on("gameSwapSeats", game.socketSwapSeats(socket, io));
  socket.on("gameJoinAsPlayer", game.socketJoinAsPlayer(socket, io));
  socket.on("gameMakeMove", game.socketMakeMove(socket, io));
  socket.on("gameStart", game.socketStart(socket, io));
  socket.on("gameWatch", game.socketWatch(socket, io));

  socket.on("communityWatch", async (body) => {
    try {
      const { auth, payload: communityId } = withAuth(z.string().uuid()).parse(body);
      await enforceAuth(auth);
      // store username so the /online endpoint can read it from socket.data
      (socket.data as { username?: string }).username = auth.username;
      await socket.join(`community:${communityId}`);
    } catch (err) {
      logSocketError(socket, err);
    }
  });

  socket.on("communityLeave", async (body) => {
    try {
      const { payload: communityId } = withAuth(z.string().uuid()).parse(body);
      await socket.leave(`community:${communityId}`);
    } catch (err) {
      logSocketError(socket, err);
    }
  });

  socket.on("matchmakingJoin", matchmaking.socketJoinQueue(socket, io));
  socket.on("matchmakingLeave", matchmaking.socketLeaveQueue(socket, io));

  socket.onAny((name, payload) => {
    const zPayload = z.object({ auth: z.object({ username: z.string() }), payload: z.any() });
    const checked = zPayload.safeParse(payload);

    if (checked.error) {
      console.log(`RECV error: ${checked.error.message}`);
    } else {
      console.log(
        `RECV [${socketId}] got ${name}${checked.data.auth.username} ${JSON.stringify(checked.data.payload)}`,
      );
    }
  });
  socket.onAnyOutgoing((name) => {
    console.log(`SEND [${socketId}] gets ${name}`);
  });
});
