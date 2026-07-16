import type { GameKey, GameStats, TotalStats } from "@shufflr/shared";

/**
 * Record identifiers used to look up keys in a database. This type
 * abbreviation is intended to suggest that the key should be a randomly
 * generated unique ID.
 */
export type RecordId = string;

/**
 * Actual JavaScript Date objects can't necessarily be stored in a database;
 * this type indicates that the string should be the result of taking a Date
 * object and turning it to a string with the Date.toISOString() method.
 */
export type DateISO = string;

/**
 * Represents a user's authorization record in the database.
 * - `user`: the user ID of the corresponding User model
 * - `password`: the password for this user
 */
export interface AuthRecord {
  userId: RecordId; // References User models
  password: string;
}

/**
 * Represents a chat document in the database.
 * - `messages`: the ordered list of messages in the chat
 * - `moveLog`: the ordered list of move log entries for this chat
 * - `createdAt`: when the chat was created
 * - `communityId`: set if this chat belongs to a community
 */
export interface ChatRecord {
  messages: RecordId[]; // References Message models
  moveLog: MoveLogEntry[];
  createdAt: DateISO;
  communityId?: RecordId; // References Community records
}

/**
 * Represents a game move log entry stored in a chat.
 * - `moveDescription`: human-readable description of the move
 * - `userId`: the user who made the move
 * - `createdAt`: when the move was made
 */
export interface MoveLogEntry {
  moveDescription: string;
  userId: RecordId;
  createdAt: DateISO;
}

/**
 * Represents a comment in the database.
 * - `text`: comment contents
 * - `createdBy`: username of the commenter
 * - `createdAt`: when the comment was made
 * - `editedAt`: when the comment was last modified
 */
export interface CommentRecord {
  text: string;
  createdBy: RecordId; // References User records
  createdAt: DateISO;
  editedAt?: DateISO;
}

/**
 * Represents a game document in the database.
 * - `type`: picks which game this is
 * - `state`: absent if the game hasn't started, or the id for the game's state
 * - `chat`: id for the game's chat
 * - `players`: active players for the game
 * - `createdAt`: when the game was created
 * - `createdBy`: username of the person who created the game
 * - `ranked`: true if this game was created through matchmaking (ELO is only updated for ranked games)
 */
export interface GameRecord {
  type: GameKey;
  state?: unknown;
  done: boolean;
  chat: RecordId; // References Chat records
  players: RecordId[]; // References User records
  createdAt: DateISO;
  createdBy: RecordId; // References User records
  ranked?: boolean;
  /** Game-specific rule options passed through from the lobby. */
  options?: unknown;
}

/**
 * Represents a message in the database.
 * - `text`: message contents
 * - `createdBy`: username of message sender
 * - `createdAt`: when the message was sent
 */
export interface MessageRecord {
  text: string;
  createdBy: RecordId; // References User records
  createdAt: DateISO;
}

/**
 * Represents a forum post as it's stored in the database.
 * - `title`: post title
 * - `text`: post contents
 * - `createdAt`: when the thread was posted
 * - `createdBy`: username of OP
 * - `comments`: replies to the post
 */
export interface ThreadRecord {
  title: string;
  text: string;
  createdAt: DateISO;
  createdBy: RecordId; // References User records
  comments: RecordId[]; // References Comment records
}

/**
 * Represents a community in the database.
 * - `name`: community name
 * - `description`: what the community is about
 * - `ownerId`: the user who created and owns the community
 * - `memberIds`: users who have joined (includes owner)
 * - `pendingIds`: join requests waiting for approval (used in sprint 2)
 * - `chatId`: the community's chat channel
 * - `createdAt`: when the community was created
 */
export interface CommunityRecord {
  name: string;
  description: string;
  ownerId: RecordId; // References User records
  memberIds: RecordId[]; // References User records
  pendingIds: RecordId[]; // TODO: implement pending member queue
  chatId: RecordId; // References Chat records
  createdAt: DateISO;
}

/**
 * Represents a game lobby tied to a community.
 * - `communityId`: the community this lobby belongs to
 * - `createdBy`: user who created the lobby
 * - `gameType`: which game will be played
 * - `maxPlayers`: max players allowed (set at creation, must be >= game's minPlayers)
 * - `playerIds`: users currently in the lobby
 * - `status`: waiting = open, in_progress = game started, finished = game done
 * - `gameId`: set once the game is started
 * - `createdAt`: when the lobby was created
 */
export interface LobbyRecord {
  communityId: RecordId; // References Community records
  createdBy: RecordId; // References User records
  gameType: GameKey;
  maxPlayers: number;
  playerIds: RecordId[]; // References User records
  status: "waiting" | "in_progress" | "finished";
  gameId?: RecordId; // References Game records, set after start
  createdAt: DateISO;
  /** Game-specific rule options chosen at lobby creation. */
  options?: unknown;
}

/**
 * Represents a user document in the database.
 * - `password`: user's password
 * - `display`: A display name
 * - `createdAt`: when this user registered.
 */
export interface UserRecord {
  username: string; // References Auth records
  display: string;
  createdAt: DateISO;
}

/**
 * Stores stats for a specific player, broken down per game type plus cross-game totals.
 * - `userId`: the player these stats belong to
 * - `byGame`: per-game-type stats including wins, losses, draws, games played, ELO, and streaks
 * - `totals`: aggregate stats across all game types
 * - `eloHistory`: per-game ELO snapshots keyed by "YYYY-MM-DD" (UTC); value is the ELO at end of that day
 * - `statsPrivate`: when true, stat read endpoints require the requesting user to be the owner
 * - `lastPlayedAt`: ISO timestamp of the player's most recent game (any type)
 * - `createdAt`: ISO timestamp of when this stats record was created
 */
export interface PlayerStatsRecord {
  userId: RecordId; // References User records
  byGame: Partial<Record<GameKey, GameStats>>;
  totals: TotalStats;
  eloHistory?: Partial<Record<GameKey, Record<string, number>>>;
  statsPrivate?: boolean;
  lastPlayedAt?: DateISO;
  createdAt: DateISO;
}
