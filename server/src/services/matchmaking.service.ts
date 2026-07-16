import { type GameKey, gamePlayerLimits } from "@shufflr/shared";
import { type GameServer, type UserWithId } from "../types.ts";
import { STARTING_ELO } from "../elo.ts";
import { getPlayerStats } from "./playerStats.service.ts";
import { createGame, joinGame, startGame } from "./game.service.ts";

class MaxHeap {
  private _heap: QueueEntry[];
  constructor() {
    this._heap = [];
  }

  private _getLeftChildIndex(parentIndex: number) {
    return 2 * parentIndex + 1;
  }

  private _getRightChildIndex(parentIndex: number) {
    return 2 * parentIndex + 2;
  }

  getParentIndex(childIndex: number) {
    return Math.floor((childIndex - 1) / 2);
  }

  hasLeftChild(index: number) {
    return this._getLeftChildIndex(index) < this._heap.length;
  }

  hasRightChild(index: number) {
    return this._getRightChildIndex(index) < this._heap.length;
  }

  hasParent(index: number) {
    return this.getParentIndex(index) >= 0;
  }

  leftChild(index: number) {
    return this._heap[this._getLeftChildIndex(index)];
  }

  rightChild(index: number) {
    return this._heap[this._getRightChildIndex(index)];
  }

  parent(index: number) {
    return this._heap[this.getParentIndex(index)];
  }

  swap(indexOne: number, indexTwo: number) {
    const temp = this._heap[indexOne];
    this._heap[indexOne] = this._heap[indexTwo];
    this._heap[indexTwo] = temp;
  }

  peek() {
    if (this._heap.length === 0) {
      return null;
    }
    return this._heap[0];
  }

  remove(index?: number) {
    if (this._heap.length === 0) {
      return null;
    }

    const i = index ?? 0;
    const item = this._heap[i];
    this._heap[i] = this._heap[this._heap.length - 1];
    this._heap.pop();
    this.heapifyDown(i);
    return item;
  }

  add(item: QueueEntry) {
    this._heap.push(item);
    this.heapifyUp();
  }

  heapifyUp() {
    let index = this._heap.length - 1;
    while (this.hasParent(index) && this.parent(index).elo < this._heap[index].elo) {
      this.swap(this.getParentIndex(index), index);
      index = this.getParentIndex(index);
    }
  }

  heapifyDown(startIndex = 0) {
    let index = startIndex;
    while (this.hasLeftChild(index)) {
      let largerChildIndex = this._getLeftChildIndex(index);
      if (this.hasRightChild(index) && this.rightChild(index).elo > this.leftChild(index).elo) {
        largerChildIndex = this._getRightChildIndex(index);
      }
      if (this._heap[index].elo > this._heap[largerChildIndex].elo) {
        break;
      } else {
        this.swap(index, largerChildIndex);
      }
      index = largerChildIndex;
    }
  }

  some(
    predicate: (value: QueueEntry, index: number, array: QueueEntry[]) => unknown,
    thisArg?: unknown,
  ): boolean {
    return this._heap.some(predicate, thisArg);
  }

  findIndex(
    predicate: (value: QueueEntry, index: number, array: QueueEntry[]) => unknown,
    thisArg?: unknown,
  ): number {
    return this._heap.findIndex(predicate, thisArg);
  }

  length(): number {
    return this._heap.length;
  }

  /**
   * Finds a valid group of players and removes them from the heap.
   *
   * Each player's `requestedPlayers` is treated as a minimum: a group is valid
   * when its size is >= the highest minimum among its members. For example, a
   * player wanting 2+ and a player wanting 3+ can match together if a third
   * player (any minimum) is also present.
   *
   * Iterates over heap-ordered candidates and greedily extends each window
   * until the size satisfies every member's minimum, then checks ELO compatibility.
   *
   * @returns The matched group, or null if no compatible group exists yet
   */
  findGroup(): QueueEntry[] | null {
    const entries = [...this._heap];

    for (let start = 0; start < entries.length; start++) {
      let end = start;
      let required = entries[start].requestedPlayers;

      // Extend the window until it satisfies the highest minimum seen so far
      while (end - start + 1 < required && end < entries.length - 1) {
        end++;
        required = Math.max(required, entries[end].requestedPlayers);
      }

      if (end - start + 1 < required) continue; // not enough players in queue

      const group = entries.slice(start, end + 1);
      if (!group.every((a) => group.every((b) => canMatch(a, b)))) continue;

      for (const player of group) {
        const idx = this.findIndex((e) => e.userId === player.userId);
        if (idx >= 0) this.remove(idx);
      }
      return group;
    }

    return null;
  }
}

/**
 * An entry in the matchmaking queue for a given game type.
 */
interface QueueEntry {
  userId: string;
  username: string;
  elo: number;
  joinedAt: Date;
  socketId: string;
  requestedPlayers: number;
}

interface GameQueue {
  minPlayers: number;
  maxPlayers: number | null;
  queue: MaxHeap;
}

/**
 * Per-game-type queues. One entry per GameKey, derived from gamePlayerLimits.
 */
const queues = Object.fromEntries(
  (Object.entries(gamePlayerLimits) as [GameKey, { min: number; max: number | null }][]).map(
    ([key, { min, max }]) => [key, { minPlayers: min, maxPlayers: max, queue: new MaxHeap() }],
  ),
) as Record<GameKey, GameQueue>;

function getGameQueue(gameKey: GameKey): GameQueue {
  return queues[gameKey];
}

/**
 * The ELO range a player will accept widens every 30 seconds.
 * Starts at ±50, grows by +50 for each additional 30-second interval.
 *
 * @param joinedAt - When the player entered the queue
 * @returns The current acceptable ELO difference
 */
function eloRange(joinedAt: Date): number {
  const waitSeconds = (Date.now() - joinedAt.getTime()) / 1000;
  const intervals = Math.floor(waitSeconds / 30);
  return 50 + intervals * 50;
}

/**
 * Returns true if the two entries are eligible to be matched.
 * A match is allowed when the ELO difference falls within the range of
 * at least one player (the more lenient player's patience wins out).
 */
function canMatch(a: QueueEntry, b: QueueEntry): boolean {
  const diff = Math.abs(a.elo - b.elo);
  return diff <= eloRange(a.joinedAt) || diff <= eloRange(b.joinedAt);
}

/**
 * Fetch a player's current ELO for a specific game type.
 * Falls back to STARTING_ELO when no stats exist yet.
 */
async function fetchElo(userId: string, gameKey: GameKey): Promise<number> {
  const stats = await getPlayerStats(userId);
  return stats?.byGame[gameKey]?.elo ?? STARTING_ELO;
}

/**
 * Add a player to the matchmaking queue for a game type.
 * If the player is already queued for that game, this is a no-op.
 *
 * @param user - Authenticated user
 * @param gameKey - The game type to queue for
 * @param socketId - The player's current socket id (used to deliver the match)
 */
export async function joinQueue(
  user: UserWithId,
  gameKey: GameKey,
  socketId: string,
  playerCount: number = 2,
): Promise<void> {
  const gameQueue = getGameQueue(gameKey);
  if (gameQueue.queue.some((e) => e.userId === user.userId)) return;

  const elo = await fetchElo(user.userId, gameKey);
  gameQueue.queue.add({
    userId: user.userId,
    username: user.username,
    elo,
    joinedAt: new Date(),
    socketId,
    requestedPlayers: playerCount,
  });
}

/**
 * Remove a player from the matchmaking queue for a specific game type.
 */
export function leaveQueue(userId: string, gameKey: GameKey): void {
  const gameQueue = getGameQueue(gameKey);
  const idx = gameQueue.queue.findIndex((e) => e.userId === userId);
  if (idx >= 0) {
    gameQueue.queue.remove(idx);
  }
}

/**
 * Remove a player from every game-type queue (called on socket disconnect).
 *
 * @param socketId - The disconnecting socket's id
 */
export function removeFromAllQueues(socketId: string): void {
  for (const gameKey of Object.keys(queues) as GameKey[]) {
    const queue = queues[gameKey].queue;
    const idx = queue.findIndex((e) => e.socketId === socketId);
    if (idx >= 0) {
      queue.remove(idx);
    }
  }
}

/**
 * Attempt to create a match for any amount of players.
 * Creates the game, adds all players, starts it, and notifies them via socket.
 * Assumes that first player in players should start the game.
 */
async function createMatch(io: GameServer, gameKey: GameKey, players: QueueEntry[]): Promise<void> {
  const users: UserWithId[] = players.map((entry) => {
    return { userId: entry.userId, username: entry.username };
  });
  const now = new Date();
  const gameInfo = await createGame(users[0], gameKey, now, true);
  const gameId = gameInfo.gameId;

  const startingUser = users[0];
  const joinGamePromises = users.splice(1, users.length).map((user) => joinGame(gameId, user));
  await Promise.all(joinGamePromises);

  await startGame(gameId, startingUser);

  players.forEach((player) => {
    io.to(player.socketId).emit("matchmakingMatched", { gameId });
  });
}

/**
 * Run one pass of the matchmaking algorithm over all queues.
 * Uses a greedy pairing strategy: iterate through the queue and match
 * the first eligible pair found.
 */
function runMatchmaking(io: GameServer): void {
  for (const gameKey of Object.keys(queues) as GameKey[]) {
    const gameQueue = getGameQueue(gameKey);
    if (gameQueue.queue.length() < gameQueue.minPlayers) continue;

    const group = gameQueue.queue.findGroup();
    if (group) void createMatch(io, gameKey, group);
  }
}

/**
 * Returns the number of players currently queued for a given game type.
 * Intended for use in tests only.
 */
export function getGameQueueSize(gameKey: GameKey): number {
  return queues[gameKey]?.queue.length() ?? 0;
}

/**
 * Returns the top (highest ELO) entry in a game queue, or null if the queue is empty.
 * Intended for use in tests only.
 */
export function peekGameQueue(gameKey: GameKey): { userId: string; elo: number } | null {
  return queues[gameKey]?.queue.peek() ?? null;
}

/**
 * Start the background matchmaking loop. Should be called once at server startup.
 * Runs a matchmaking pass every second.
 *
 * @param io - The Socket.IO server instance
 */
export function startMatchmakingLoop(io: GameServer): void {
  setInterval(() => {
    runMatchmaking(io);
  }, 1000);
}
