import { type GameInfo, type GameKey, type TaggedGameView } from "@shufflr/shared";
import { createChat } from "./chat.service.ts";
import {
  populateSafeUserInfo,
  batchPopulateSafeUserInfo,
  isBotUserId,
  makeBotUserId,
} from "./user.service.ts";
import { type GameServicer } from "../games/gameServiceManager.ts";
import { nimGameService } from "../games/nim.ts";
import { guessGameService } from "../games/guess.ts";
import { crazyEightsGameService } from "../games/crazyEights.ts";
import { switchGameService } from "../games/switch.ts";
import { presidentGameService } from "../games/president.ts";
import { euchreGameService } from "../games/euchre.ts";
import { pinochleGameService } from "../games/pinochle.ts";
import { spadesGameService } from "../games/spades.ts";
import { ginRummyGameService } from "../games/ginRummy.ts";
import { gameObservers } from "../games/gameObserver.ts";
import { botMoveGenerators } from "../games/botMoves.ts";
import { type GameViewUpdates, type UserWithId } from "../types.ts";
import { GameRepo } from "../repository.ts";
import { recordGameOutcomes } from "./playerStats.service.ts";

/**
 * The service interface for individual games
 */
export const gameServices: { [key in GameKey]: GameServicer } = {
  nim: nimGameService,
  guess: guessGameService,
  crazyEights: crazyEightsGameService,
  switch: switchGameService,
  president: presidentGameService,
  euchre: euchreGameService,
  pinochle: pinochleGameService,
  spades: spadesGameService,
  ginRummy: ginRummyGameService,
};

/** Record game outcomes, but skip entirely if any bot is in the game (practice match). */
async function recordHumanOutcomes(
  gameType: GameKey,
  players: string[],
  state: unknown,
  lastPlayerIndex: number,
) {
  if (players.some((p) => isBotUserId(p))) return;

  const allOutcomes = gameObservers[gameType].determineOutcomes(state, players, lastPlayerIndex);
  await recordGameOutcomes(players, gameType, allOutcomes);
}

/**
 * Expand a stored game
 *
 * @param gameId - Valid game id
 * @returns the expanded game info object
 */
async function populateGameInfo(gameId: string): Promise<GameInfo> {
  const game = await GameRepo.get(gameId);
  return {
    gameId,
    createdBy: await populateSafeUserInfo(game.createdBy),
    chat: game.chat,
    createdAt: new Date(game.createdAt),
    players: await Promise.all(game.players.map(populateSafeUserInfo)),
    type: game.type,
    status: !game.state ? "waiting" : game.done ? "done" : "active",
    minPlayers: gameServices[game.type].minPlayers,
  };
}

/**
 * Create and store a new game
 *
 * @param user - Initial player in the game's waiting room
 * @param type - Game key
 * @param createdAt - Creation time for this game
 * @returns the new game's info object
 */
export async function createGame(
  user: UserWithId,
  type: GameKey,
  createdAt: Date,
  ranked = false,
  options?: unknown,
): Promise<GameInfo> {
  const chat = await createChat(createdAt);
  const gameId = await GameRepo.add({
    type,
    done: false,
    chat: chat.chatId,
    createdAt: createdAt.toISOString(),
    createdBy: user.userId,
    players: [user.userId],
    ranked,
    options,
  });
  return populateGameInfo(gameId);
}

/**
 * Retrieves a single game from the database. If you expect the id to be valid, use `forceGameById`.
 *
 * @param gameId - Ostensible game id
 * @returns the game's info object, or null
 */
export async function getGameById(gameId: string): Promise<GameInfo | null> {
  const game = await GameRepo.find(gameId);
  if (!game) return null;
  return populateGameInfo(gameId);
}

/**
 * Adds a user to a game that hasn't started yet. If the resulting game object has the maximum
 * allowed number of players, it is the responsibility of the caller to start the game.
 *
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @returns the game's info object, with the `user` listed among the players
 * @throws if the game id is not valid, if the game has started, or if the game cannot accept more
 * players
 */
export async function joinGame(gameId: string, user: UserWithId): Promise<GameInfo> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} joining invalid game`);
  if (game.state) {
    throw new Error(`user ${user.username} joining game that started`);
  }
  if (game.players.some((userId) => userId === user.userId)) {
    throw new Error(`user ${user.username} joining game they are in already`);
  }
  if (game.players.length === gameServices[game.type].maxPlayers) {
    throw new Error(`user ${user.username} joining full`);
  }

  game.players = [...game.players, user.userId];
  await GameRepo.set(gameId, game);

  return populateGameInfo(gameId);
}

/**
 * Initializes a game that hasn't started yet
 *
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @returns the necessary views for everyone watching the game
 * @throws if the game id is not valid, if the game already started, or if the game lacks enough
 * players to start
 */
export async function startGame(gameId: string, user: UserWithId): Promise<GameViewUpdates> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} starting invalid game`);
  if (game.state) {
    throw new Error(`user ${user.username} starting game that started`);
  }

  const key: GameKey = game.type;

  if (game.players.length < gameServices[key].minPlayers) {
    throw new Error(`user ${user.username} starting underpopulated game`);
  }
  if (!game.players.some((userId) => userId === user.userId)) {
    throw new Error(`user ${user.username} starting game they're not in`);
  }
  const { state, views } = gameServices[key].create(game.players, game.options);

  game.state = state;
  await GameRepo.set(gameId, game);

  return Promise.resolve(views);
}

const GAME_LIST_PAGE_SIZE = 20;

export interface GameListPage {
  games: GameInfo[];
  hasMore: boolean;
}

export interface GameListFilters {
  page?: number;
  limit?: number;
  statuses?: string[];
  since?: string;
  gameTypes?: string[];
  playerBuckets?: string[];
  player?: string;
  createdBy?: string;
}

function withinPeriod(date: Date, since: string): boolean {
  if (since === "all" || !since) return true;
  const ms: Record<string, number> = { today: 86400000, week: 604800000, month: 2592000000 };
  return Date.now() - date.getTime() <= (ms[since] ?? Infinity);
}

function playerBucket(count: number): string {
  return count === 1 ? "1" : count === 2 ? "2" : "3+";
}

/**
 * Get a paginated, filtered list of games ordered reverse chronologically.
 */
export async function getGames(filters: GameListFilters = {}): Promise<GameListPage> {
  const {
    page = 1,
    limit = GAME_LIST_PAGE_SIZE,
    statuses,
    since = "all",
    gameTypes,
    playerBuckets,
    player,
    createdBy,
  } = filters;

  // Fetch all raw records in one iterator pass (avoids N individual GameRepo.get calls).
  const entries = await GameRepo.getAll();

  // Pre-filter on fields available in the raw record — no user lookups needed.
  const preFiltered = entries.filter(([, g]) => {
    if (gameTypes?.length && !gameTypes.includes(g.type)) return false;
    if (!withinPeriod(new Date(g.createdAt), since)) return false;
    if (statuses?.length) {
      const status = !g.state ? "waiting" : g.done ? "done" : "active";
      if (!statuses.includes(status)) return false;
    }
    if (playerBuckets?.length && !playerBuckets.includes(playerBucket(g.players.length)))
      return false;
    return true;
  });

  // Sort by createdAt descending on raw records (no user info needed).
  preFiltered.sort(
    ([, a], [, b]) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  // Collect the unique user IDs we'll need: all of pre-filtered when username
  // filters are active (we must check usernames before paginating), otherwise
  // just the page slice (we only need user info for what we'll return).
  const needUsernameFilter = !!(player || createdBy);
  const targetEntries = needUsernameFilter ? preFiltered : preFiltered;

  const userIdSet = new Set<string>();
  for (const [, g] of targetEntries) {
    userIdSet.add(g.createdBy);
    for (const pid of g.players) userIdSet.add(pid);
  }
  const userMap = await batchPopulateSafeUserInfo([...userIdSet]);

  // Apply username-based filters now that user info is resolved.
  const filtered = needUsernameFilter
    ? preFiltered.filter(([, g]) => {
        if (player && !g.players.some((pid) => userMap.get(pid)?.username === player)) return false;
        if (createdBy && userMap.get(g.createdBy)?.username !== createdBy) return false;
        return true;
      })
    : preFiltered;

  // Paginate and assemble only the page slice into full GameInfo objects.
  const start = (page - 1) * limit;
  const games: GameInfo[] = filtered.slice(start, start + limit).map(([gameId, g]) => ({
    gameId,
    createdBy: userMap.get(g.createdBy)!,
    chat: g.chat,
    createdAt: new Date(g.createdAt),
    players: g.players.map((pid) => userMap.get(pid)!),
    type: g.type,
    status: !g.state ? "waiting" : g.done ? "done" : "active",
    minPlayers: gameServices[g.type].minPlayers,
  }));

  return { games, hasMore: start + limit < filtered.length };
}

/**
 * Represents the result of a game update, including view updates and the
 * move description suffix (the display name is prepended by the caller).
 */
export interface GameUpdateResult {
  views: GameViewUpdates;
  moveDescription: string;
  chatId: string;
  isDone: boolean;
}

/**
 * Updates a game state and returns the necessary view updates
 *
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @param move - Unsanitized game move
 * @returns the view updates and move description to send to players and watchers
 * @throws if the game id or move is not valid
 */
export async function updateGame(
  gameId: string,
  user: UserWithId,
  move: unknown,
): Promise<GameUpdateResult> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} acted on an invalid game`);
  if (!game.state) {
    throw new Error(`user ${user.username} made a move in game of that hadn't started`);
  }
  const playerIndex = game.players.findIndex((userId) => userId === user.userId);
  if (playerIndex < 0) {
    throw new Error(`user ${user.username} made a move in a game they weren't playing`);
  }
  const result = gameServices[game.type].update(game.state, move, playerIndex, game.players);
  if (!result) throw new Error(`user ${user.username} made an invalid move in ${game.type}`);

  game.state = result.state;
  game.done = game.done || result.done;
  await GameRepo.set(gameId, game);

  if (result.done && game.ranked) {
    await recordHumanOutcomes(game.type, game.players, result.state, playerIndex);
  }

  return {
    views: result.views,
    moveDescription: result.moveDescription,
    chatId: game.chat,
    isDone: result.done,
  };
}

/**
 * View a game as a specific user
 * @param gameId - Ostensible game id
 * @param user - Authenticated user
 * @returns A boolean for whether that user is a player, the player's view, and the list of players
 */
export async function viewGame(gameId: string, user: UserWithId) {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error(`user ${user.username} viewed an invalid game id`);
  const playerIndex = game.players.findIndex((userId) => userId === user.userId);
  let view: TaggedGameView | null = null;
  if (game.state) {
    view = gameServices[game.type].view(game.state, playerIndex);
  }
  return {
    isPlayer: playerIndex >= 0,
    view,
    players: await Promise.all(game.players.map(populateSafeUserInfo)),
  };
}

/**
 * Swaps two players' seats in a game that hasn't started yet.
 * Only the game creator (first player) may do this.
 *
 * @param gameId - Valid game id
 * @param userId - The requesting user's id (must be the creator)
 * @param indexA - First seat index to swap
 * @param indexB - Second seat index to swap
 * @returns the game's info object with seats reordered
 */
export async function swapGameSeats(
  gameId: string,
  userId: string,
  indexA: number,
  indexB: number,
): Promise<GameInfo> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error("swapping seats on invalid game");
  if (game.state) throw new Error("cannot swap seats after game started");
  if (game.createdBy !== userId) throw new Error("only the creator can swap seats");
  if (
    indexA < 0 ||
    indexB < 0 ||
    indexA >= game.players.length ||
    indexB >= game.players.length ||
    indexA === indexB
  ) {
    throw new Error("invalid seat indices");
  }

  const players = [...game.players];
  [players[indexA], players[indexB]] = [players[indexB], players[indexA]];
  game.players = players;
  await GameRepo.set(gameId, game);
  return populateGameInfo(gameId);
}

/**
 * Creates a new game with the same type, options, and player roster as the
 * finished game. Seat order is preserved. Any user in the original game may
 * request a rematch.
 *
 * @param gameId - Finished game id to rematch
 * @param user - Requesting user (must be a player in the original game)
 * @returns the new game's info object
 */
export async function rematchGame(gameId: string, user: UserWithId): Promise<GameInfo> {
  const original = await GameRepo.find(gameId);
  if (!original) throw new Error("invalid game for rematch");
  if (!original.done) throw new Error("game not finished");
  if (!original.players.some((id) => id === user.userId)) {
    throw new Error("user not in original game");
  }

  const chat = await createChat(new Date());
  const newGameId = await GameRepo.add({
    type: original.type,
    done: false,
    chat: chat.chatId,
    createdAt: new Date().toISOString(),
    createdBy: user.userId,
    players: [...original.players],
    ranked: original.ranked === true,
    options: original.options,
  });
  return populateGameInfo(newGameId);
}

/**
 * Adds bot players to a game that hasn't started yet.
 *
 * @param gameId - Valid game id
 * @param count - Number of bots to add
 * @returns the game's info object with bots included
 */
export async function addBotsToGame(gameId: string, count: number): Promise<GameInfo> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error("adding bots to invalid game");
  if (game.state) throw new Error("cannot add bots after game started");

  const existingBotCount = game.players.filter(isBotUserId).length;
  const maxAllowed = gameServices[game.type].maxPlayers;
  const slotsAvailable = maxAllowed !== null ? maxAllowed - game.players.length : count;
  const toAdd = Math.min(count, slotsAvailable);

  for (let i = 0; i < toAdd; i++) {
    game.players.push(makeBotUserId(existingBotCount + i));
  }
  await GameRepo.set(gameId, game);
  return populateGameInfo(gameId);
}

/**
 * Removes bot players from a game that hasn't started yet.
 *
 * @param gameId - Valid game id
 * @param count - Number of bots to remove
 * @returns the game's info object with bots removed
 */
export async function removeBotsFromGame(gameId: string, count: number): Promise<GameInfo> {
  const game = await GameRepo.find(gameId);
  if (!game) throw new Error("removing bots from invalid game");
  if (game.state) throw new Error("cannot remove bots after game started");

  let removed = 0;
  for (let i = game.players.length - 1; i >= 0 && removed < count; i--) {
    if (isBotUserId(game.players[i])) {
      game.players.splice(i, 1);
      removed++;
    }
  }
  await GameRepo.set(gameId, game);
  return populateGameInfo(gameId);
}

/**
 * Result of a single bot move step, used to accumulate chat log entries.
 */
export interface BotMoveResult {
  views: GameViewUpdates;
  moveDescription: string;
  botUserId: string;
  isDone: boolean;
}

/**
 * Determine which bot player index should move next, or -1 if none.
 * For turn-based games (currentPlayer/nextPlayer), checks that one.
 * For free-form games (Guess), finds the first bot that hasn't acted.
 */
function nextBotPlayer(state: unknown, players: string[], gameType: GameKey): number {
  const s = state as Record<string, unknown>;

  const turnPlayer =
    (s.currentPlayer as number | undefined) ?? (s.nextPlayer as number | undefined);
  if (turnPlayer !== undefined) {
    return isBotUserId(players[turnPlayer] ?? "") ? turnPlayer : -1;
  }

  // Free-form game (Guess): find first bot that hasn't guessed
  if (gameType === "guess") {
    const guesses = s.guesses as (number | null)[] | undefined;
    if (!guesses) return -1;
    for (let i = 0; i < players.length; i++) {
      if (isBotUserId(players[i]) && guesses[i] === null) return i;
    }
  }

  return -1;
}

/**
 * Runs the bot auto-play loop: if the current player is a bot, generate a
 * random valid move, apply it, and repeat until a human player's turn or the
 * game ends.
 *
 * @param gameId - Valid game id
 * @returns an array of bot move results (may be empty if no bots acted)
 */
export async function runBotMoves(gameId: string): Promise<BotMoveResult[]> {
  const results: BotMoveResult[] = [];
  const maxIterations = 200;

  for (let i = 0; i < maxIterations; i++) {
    const game = await GameRepo.find(gameId);
    if (!game || !game.state || game.done) break;

    const botIdx = nextBotPlayer(game.state, game.players, game.type);
    if (botIdx < 0) break;

    const botUserId = game.players[botIdx];
    const move = botMoveGenerators[game.type](game.state);
    const result = gameServices[game.type].update(game.state, move, botIdx, game.players);
    if (!result) break;

    game.state = result.state;
    game.done = game.done || result.done;
    await GameRepo.set(gameId, game);

    if (result.done) {
      await recordHumanOutcomes(game.type, game.players, result.state, botIdx);
    }

    results.push({
      views: result.views,
      moveDescription: result.moveDescription,
      botUserId,
      isDone: result.done,
    });

    if (result.done) break;
  }

  return results;
}
