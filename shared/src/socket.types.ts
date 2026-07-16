import {
  type ChatInfo,
  type ChatMoveLogPayload,
  type ChatNewMessagePayload,
  type ChatUserJoinedPayload,
  type ChatUserLeftPayload,
} from "./chat.types.ts";
import { type NewMessagePayload } from "./message.types.ts";
import { type WithAuth } from "./auth.types.ts";
import {
  type GameKey,
  type GameMakeMovePayload,
  type GamePlayInfo,
  type JoinQueuePayload,
  type TaggedGameView,
} from "./game.types.ts";
import { type SafeUserInfo } from "./user.types.ts";
import { type LeaderboardSnapshot } from "./playerStats.types.ts";

/**
 * The Socket.io interface for client to server communication
 */
export interface ClientToServerEvents {
  chatJoin: (payload: WithAuth<string>) => void;
  chatLeave: (payload: WithAuth<string>) => void;
  chatSendMessage: (payload: WithAuth<NewMessagePayload>) => void;
  gameAddBots: (payload: WithAuth<{ gameId: string; count: number }>) => void;
  gameRemoveBots: (payload: WithAuth<{ gameId: string; count: number }>) => void;
  gameSwapSeats: (payload: WithAuth<{ gameId: string; indexA: number; indexB: number }>) => void;
  gameJoinAsPlayer: (payload: WithAuth<string>) => void;
  gameMakeMove: (payload: WithAuth<GameMakeMovePayload>) => void;
  gameStart: (payload: WithAuth<string>) => void;
  gameWatch: (payload: WithAuth<string>) => void;
  matchmakingJoin: (payload: WithAuth<JoinQueuePayload>) => void;
  matchmakingLeave: (payload: WithAuth<GameKey>) => void;
  leaderboardWatch: (payload: WithAuth<number>) => void;
  leaderboardLeave: () => void;
  leaderboardCommunityWatch: (payload: WithAuth<{ page: number; communityId: string }>) => void;
  leaderboardCommunityLeave: (payload: { communityId: string }) => void;
  communityWatch: (payload: WithAuth<string>) => void;
  communityLeave: (payload: WithAuth<string>) => void;
}

/**
 * The Socket.io interface for server to client information
 */
export interface ServerToClientEvents {
  chatJoined: (payload: ChatInfo) => void;
  chatMoveLog: (payload: ChatMoveLogPayload) => void;
  chatNewMessage: (payload: ChatNewMessagePayload) => void;
  chatUserJoined: (payload: ChatUserJoinedPayload) => void;
  chatUserLeft: (payload: ChatUserLeftPayload) => void;
  gamePlayersUpdated: (payload: SafeUserInfo[]) => void;
  gameStateUpdated: (payload: TaggedGameView & { forPlayer: boolean; isDone: boolean }) => void;
  gameWatched: (payload: GamePlayInfo) => void;
  gameRematched: (payload: { newGameId: string }) => void;
  matchmakingMatched: (payload: { gameId: string }) => void;
  leaderboardUpdated: (payload: LeaderboardSnapshot) => void;
  lobbyUpdated: (payload: { communityId: string }) => void;
  communityUpdated: (payload: { communityId: string }) => void;
}
