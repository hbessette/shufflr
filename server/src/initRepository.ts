import { randomUUID } from "node:crypto";
import { getUserByUsername } from "./services/auth.service.ts";
import {
  AuthRepo,
  ChatRepo,
  CommentRepo,
  CommunityRepo,
  GameRepo,
  LobbyRepo,
  MessageRepo,
  PlayerStatsRepo,
  ThreadRepo,
  UserRepo,
} from "./repository.ts";
import type { GameRecord, ThreadRecord } from "./models.ts";
import { createChat } from "./services/chat.service.ts";
import { createUser, updateUser } from "./services/user.service.ts";
import { recordGameOutcomes } from "./services/playerStats.service.ts";
import { gameObservers } from "./games/gameObserver.ts";
import type { PlayerResult } from "./games/gameObserver.ts";
import type { GameKey, PresidentRole } from "@shufflr/shared";

/** Reset stored games with example data. */
async function resetStoredGames() {
  const user0id = (await getUserByUsername("user0"))!.userId;
  const user1id = (await getUserByUsername("user1"))!.userId;
  const user2id = (await getUserByUsername("user2"))!.userId;
  const user3id = (await getUserByUsername("user3"))!.userId;

  const recently = new Date(new Date().getTime() - 6 * 60 * 60 * 1000);
  const storedGames: { [key: string]: GameRecord } = {
    [randomUUID().toString()]: {
      type: "nim",
      state: { remaining: 0, nextPlayer: 1 },
      done: true,
      chat: (await createChat(new Date("2025-04-21"))).chatId,
      players: [user2id, user3id],
      createdAt: new Date("2025-04-21").toISOString(),
      createdBy: user2id,
    },
    [randomUUID().toString()]: {
      type: "guess",
      state: { secret: 43, guesses: [null, 2, 99, null] },
      done: false,
      chat: (await createChat(recently)).chatId,
      players: [user1id, user0id, user3id, user2id],
      createdAt: recently.toISOString(),
      createdBy: user1id,
    },
    [randomUUID().toString()]: {
      type: "nim",
      done: false,
      chat: (await createChat(new Date())).chatId,
      players: [user1id],
      createdAt: new Date().toISOString(),
      createdBy: user1id,
    },
  };

  await GameRepo.clear();
  await Promise.all(Object.entries(storedGames).map(([id, entry]) => GameRepo.set(id, entry)));
}

/** Reset stored threads with example data */
async function resetStoredThreads() {
  const user0id = (await getUserByUsername("user0"))!.userId;
  const user1id = (await getUserByUsername("user1"))!.userId;
  const user2id = (await getUserByUsername("user2"))!.userId;
  const user3id = (await getUserByUsername("user3"))!.userId;

  const storedThreads: { [key: string]: ThreadRecord } = {
    abadcafeabadcafeabadcafe: {
      createdBy: user1id,
      createdAt: new Date().toISOString(),
      title: "Nim?",
      text: "Is anyone around that wants to play Nim? I'll be here for the next hour or so.",
      comments: [],
    },
    deadbeefdeadbeefdeadbeef: {
      createdBy: user1id,
      createdAt: new Date("2025-04-02").toISOString(),
      title: "Hello game knights",
      text: "I'm a big Nim buff and am excited to join this community.",
      comments: [],
    },
    [randomUUID().toString()]: {
      createdBy: user3id,
      createdAt: new Date(new Date().getTime() - 6 * 24 * 60 * 60 * 1000).toISOString(),
      title: "Other games?",
      text: "Nim is great, but I'm hoping some new strategy games will get introduced soon.",
      comments: [],
    },
    [randomUUID().toString()]: {
      createdBy: user2id,
      createdAt: new Date("2025-04-04").toISOString(),
      title: "Strategy guide?",
      text: "I'm pretty confused about the right strategy for Nim, is there anyone around who can help explain this?",
      comments: [],
    },
    [randomUUID().toString()]: {
      createdBy: user0id,
      createdAt: new Date(new Date().getTime() - 1.5 * 24 * 60 * 60 * 1000).toISOString(),
      title: "New game: multiplayer number guesser!",
      text: "Strategy.town now has an exciting new game: guess! Try it out today: multiple people can join this exciting game, and guess a number between 1 and 100!",
      comments: [],
    },
  };
  await ThreadRepo.clear();
  await Promise.all(Object.entries(storedThreads).map(([id, entry]) => ThreadRepo.set(id, entry)));
}

/** Reset stored communities with example data */
async function resetStoredCommunities() {
  const user0id = (await getUserByUsername("user0"))!.userId;
  const user1id = (await getUserByUsername("user1"))!.userId;
  const user2id = (await getUserByUsername("user2"))!.userId;
  const user3id = (await getUserByUsername("user3"))!.userId;

  await CommunityRepo.clear();

  const chat1 = await createChat(new Date("2025-01-15"));
  await CommunityRepo.add({
    name: "Nim Enthusiasts",
    description: "for people who love the game of nim",
    ownerId: user0id,
    memberIds: [user0id, user1id, user2id],
    pendingIds: [],
    chatId: chat1.chatId,
    createdAt: new Date("2025-01-15").toISOString(),
  });

  const chat2 = await createChat(new Date());
  await CommunityRepo.add({
    name: "Strategy Gamers",
    description: "all kinds of strategy games welcome here",
    ownerId: user1id,
    memberIds: [user1id],
    pendingIds: [user3id], // user3 is pending, used in accept/reject tests
    chatId: chat2.chatId,
    createdAt: new Date().toISOString(),
  });
}

/** Reset stored users with example data */
async function resetStoredUsers() {
  await UserRepo.clear();

  await createUser("user0", "pwd0000", new Date());
  await createUser("user1", "pwd1111", new Date());
  await createUser("user2", "pwd2222", new Date());
  await createUser("user3", "pwd3333", new Date());

  await updateUser("user0", { display: "The Knight Of Games" });
  await updateUser("user1", { display: "Yāo" });
  await updateUser("user2", { display: "Sénior Dos" });
  await updateUser("user3", { display: "Frau Drei" });
}

const FAKE_USERNAMES = [
  "alice",
  "bob",
  "charlie",
  "diana",
  "evan",
  "fiona",
  "george",
  "hannah",
  "ivan",
  "julia",
  "kevin",
  "laura",
  "marco",
  "nina",
  "oscar",
  "petra",
  "quinn",
  "rafael",
  "sara",
  "tobias",
  "ursula",
  "victor",
  "wendy",
  "xavier",
  "yuki",
  "zelda",
  "aaron",
  "bella",
  "carlos",
  "delia",
  "eli",
  "freya",
  "gabriel",
  "hana",
  "igor",
  "jade",
  "kai",
  "luna",
  "miguel",
  "nora",
  "oliver",
  "pia",
  "remy",
  "stella",
  "teo",
  "uma",
  "vance",
  "willa",
  "xena",
  "yusuf",
];

/** Create 50 fake users, each with at least 5 completed games. */
export async function seedFakeUsers() {
  const userIds: string[] = [];
  for (let i = 0; i < 50; i++) {
    const username = FAKE_USERNAMES[i];
    await createUser(username, `fakePwd${String(i).padStart(2, "0")}`, new Date());
    const auth = await getUserByUsername(username);
    userIds.push(auth!.userId);
  }

  const gameKeys = Object.keys(gameObservers) as GameKey[];

  type PendingGame = {
    gameKey: GameKey;
    state: unknown;
    players: string[];
    outcomes: PlayerResult[];
    createdAt: Date;
    createdBy: string;
  };

  // Build all games first so they can be sorted chronologically before recording.
  // Recording outcomes out-of-order causes the ELO history to diverge from the
  // current ELO, because history entries are keyed by date.
  const pending: PendingGame[] = [];

  for (let i = 0; i < 50; i++) {
    const player0Id = userIds[i];
    const player1Id = userIds[(i + 1) % 50];

    for (const gameKey of gameKeys) {
      for (let g = 0; g < 5; g++) {
        const hoursAgo = Math.floor(Math.random() * 7 * 24);
        const createdAt = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);

        let state: unknown;
        let players: string[];
        let outcomes: PlayerResult[];

        if (gameKey === "nim") {
          players = [player0Id, player1Id];
          const lastMover = Math.random() < 0.5 ? 0 : 1;
          state = { remaining: 0, nextPlayer: lastMover };
          outcomes = gameObservers.nim.determineOutcomes(state, players, lastMover);
        } else if (gameKey === "guess") {
          const usedIndices = new Set([i, (i + 1) % 50]);
          const extraCount = Math.floor(Math.random() * 3);
          const extras: string[] = [];
          for (let e = 0; e < extraCount; e++) {
            let idx: number;
            do {
              idx = Math.floor(Math.random() * 50);
            } while (usedIndices.has(idx));
            usedIndices.add(idx);
            extras.push(userIds[idx]);
          }
          players = [player0Id, player1Id, ...extras];
          const secret = Math.floor(Math.random() * 100) + 1;
          const guesses = players.map(() => Math.floor(Math.random() * 100) + 1);
          state = { secret, guesses };
          outcomes = gameObservers.guess.determineOutcomes(state, players, 0);
        } else if (gameKey === "president") {
          // President requires 4 players and a roles array
          const usedIndices = new Set([i, (i + 1) % 50]);
          const extras: string[] = [];
          for (let e = 0; e < 2; e++) {
            let idx: number;
            do {
              idx = Math.floor(Math.random() * 50);
            } while (usedIndices.has(idx));
            usedIndices.add(idx);
            extras.push(userIds[idx]);
          }
          players = [player0Id, player1Id, ...extras];
          const roles: PresidentRole[] = ["president", "vicePresident", "viceToilet", "toilet"];
          for (let r = roles.length - 1; r > 0; r--) {
            const j = Math.floor(Math.random() * (r + 1));
            [roles[r], roles[j]] = [roles[j], roles[r]];
          }
          state = { roles };
          outcomes = gameObservers.president.determineOutcomes(state, players, 0);
        } else if (gameKey === "euchre") {
          // Euchre requires exactly 4 players: team 0 = indices 0&2, team 1 = indices 1&3
          const usedIndices = new Set([i, (i + 1) % 50]);
          const extras: string[] = [];
          for (let e = 0; e < 2; e++) {
            let idx: number;
            do {
              idx = Math.floor(Math.random() * 50);
            } while (usedIndices.has(idx));
            usedIndices.add(idx);
            extras.push(userIds[idx]);
          }
          players = [player0Id, player1Id, ...extras];
          const winTeam = Math.random() < 0.5 ? 0 : 1;
          const winScore = 10 + Math.floor(Math.random() * 3); // 10–12
          const loseScore = Math.floor(Math.random() * 9); // 0–8
          const scores: [number, number] =
            winTeam === 0 ? [winScore, loseScore] : [loseScore, winScore];
          state = { scores };
          outcomes = gameObservers.euchre.determineOutcomes(state, players, 0);
        } else if (gameKey === "pinochle") {
          // Pinochle requires exactly 4 players: team 0 = seats 0&2, team 1 = seats 1&3
          const usedIndices = new Set([i, (i + 1) % 50]);
          const extras: string[] = [];
          for (let e = 0; e < 2; e++) {
            let idx: number;
            do {
              idx = Math.floor(Math.random() * 50);
            } while (usedIndices.has(idx));
            usedIndices.add(idx);
            extras.push(userIds[idx]);
          }
          players = [player0Id, player1Id, ...extras];
          const spadesWinTeam = Math.random() < 0.5 ? 0 : 1;
          const spadesWinScore = 200 + Math.floor(Math.random() * 30); // 200–229
          const spadesLoseScore = Math.floor(Math.random() * 181); // 0–180
          const spadesScores: [number, number] =
            spadesWinTeam === 0
              ? [spadesWinScore, spadesLoseScore]
              : [spadesLoseScore, spadesWinScore];
          state = { scores: spadesScores };
          outcomes = gameObservers.pinochle.determineOutcomes(state, players, 0);
        } else if (gameKey === "spades") {
          // Spades requires exactly 4 players: team 0 = indices 0&2, team 1 = indices 1&3
          const usedIndices = new Set([i, (i + 1) % 50]);
          const extras: string[] = [];
          for (let e = 0; e < 2; e++) {
            let idx: number;
            do {
              idx = Math.floor(Math.random() * 50);
            } while (usedIndices.has(idx));
            usedIndices.add(idx);
            extras.push(userIds[idx]);
          }
          players = [player0Id, player1Id, ...extras];
          const winTeam = Math.random() < 0.5 ? 0 : 1;
          const winScore = 200 + Math.floor(Math.random() * 30); // 200–229
          const loseScore = Math.floor(Math.random() * 180); // 0–179
          const scores: [number, number] =
            winTeam === 0 ? [winScore, loseScore] : [loseScore, winScore];
          state = { scores };
          outcomes = gameObservers.spades.determineOutcomes(state, players, 0);
        } else if (gameKey === "ginRummy") {
          players = [player0Id, player1Id];
          const winIdx = Math.random() < 0.5 ? 0 : 1;
          const winScore = 100 + Math.floor(Math.random() * 50); // 100–149
          const loseScore = Math.floor(Math.random() * 90); // 0–89
          const scores: [number, number] =
            winIdx === 0 ? [winScore, loseScore] : [loseScore, winScore];
          state = { scores, phase: "finished" };
          outcomes = gameObservers.ginRummy.determineOutcomes(state, players, 0);
        } else {
          // crazyEights, switch
          players = [player0Id, player1Id];
          const winner = Math.floor(Math.random() * players.length);
          state = { winner };
          outcomes = gameObservers[gameKey].determineOutcomes(state, players, winner);
        }

        pending.push({ gameKey, state, players, outcomes, createdAt, createdBy: player0Id });
      }
    }
  }

  // Process oldest-first so ELO history entries match the actual ELO trajectory.
  pending.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  for (const game of pending) {
    const chat = await createChat(game.createdAt);
    await GameRepo.add({
      type: game.gameKey,
      state: game.state,
      done: true,
      chat: chat.chatId,
      players: game.players,
      createdAt: game.createdAt.toISOString(),
      createdBy: game.createdBy,
    });
    await recordGameOutcomes(
      game.players,
      game.gameKey,
      game.outcomes,
      game.createdAt.toISOString(),
    );
  }
}

export async function resetEverythingToDefaults() {
  await AuthRepo.clear();
  await ChatRepo.clear();
  await CommentRepo.clear();
  await CommunityRepo.clear();
  await GameRepo.clear();
  await LobbyRepo.clear();
  await MessageRepo.clear();
  await PlayerStatsRepo.clear();
  await ThreadRepo.clear();
  await UserRepo.clear();

  await resetStoredUsers();
  await resetStoredThreads();
  await resetStoredGames();
  await resetStoredCommunities();
}
