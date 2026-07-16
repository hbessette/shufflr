import { createRepo } from "./keyv.ts";
import type {
  AuthRecord,
  ChatRecord,
  CommentRecord,
  CommunityRecord,
  GameRecord,
  LobbyRecord,
  MessageRecord,
  PlayerStatsRecord,
  ThreadRecord,
  UserRecord,
} from "./models.ts";

export const AuthRepo = createRepo<AuthRecord>("auth");
export const ChatRepo = createRepo<ChatRecord>("chat");
export const CommentRepo = createRepo<CommentRecord>("comment");
export const CommunityRepo = createRepo<CommunityRecord>("community");
export const GameRepo = createRepo<GameRecord>("game");
export const LobbyRepo = createRepo<LobbyRecord>("lobby");
export const MessageRepo = createRepo<MessageRecord>("message");
export const PlayerStatsRepo = createRepo<PlayerStatsRecord>("playerStats");
export const ThreadRepo = createRepo<ThreadRecord>("thread");
export const UserRepo = createRepo<UserRecord>("user");
