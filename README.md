# Shufflr

Shufflr is a web application that allows users to play card games, join
communities, and earn achievements. It was completed as part of the final
project for group 310 of Adeel Bhutta's CS4530 course at Northeastern
University in Spring 2026.

## Viewing

The application is deployed at <https://shufflr.group310.k0rg.org>. as well as
<https://gamenite-4530-sp26-310.onrender.com/>.

The <https://shufflr.group310.k0rg.org> is preferred as it is always-on and
the DB is hosted alongside the server for better performance.

You can login with the following users who have stats pre-populated from fake
game data:

| Username | Password  |
| -------- | --------- |
| alice    | fakePwd00 |
| bob      | fakePwd01 |
| charlie  | fakePwd02 |
| diana    | fakePwd03 |

## Getting Started

Run `npm install` in the root directory to install all dependencies for the
`client`, `server`, and `shared` folders.

### Working on the application

To run shufflr locally in development mode, do one of the following:

1. Run `npm run dev` in the top-level directory
2. Open two terminal windows
   - In the first, navigate to the `server` directory and run `npm run dev`
   - In the second, navigate to the `client` directory and also run
     `npm run dev`

The second terminal window, the one in the `client` directory, shows a URL
that you should go to to preview the application, probably
<http://localhost:4530/>. You can use the default username/password
combinations user0/pwd0000, user1/pwd1111, user2/pwd2222, and user3/pwd3333 to
log in.

### Checking the application

Checks can be run on every part of the application at once by running the
following commands from the repository root:

- `npm run check` - Checks all three projects with TypeScript
- `npm run lint` - Checks all three projects with ESLint
- `npm run test` - Runs Vitest tests on all three projects and end-to-end
  Playwright tests

### Building the application

If you want to deploy the application or build it in production mode, running
`npm run build -w=client` in the root of the repository will create the
production build of the client. Then, the server can be started in production
mode by running `npm start -w=server` and accessed by going to
<http://localhost:8000/>.

#### Docker Build

A docker-compose and dockerfile are included for building and running the
application in a containerized environment. To build the docker image, run
`docker compose build` from the root of the repository. Then, to start the
application, run `docker compose up`. The application will be accessible at
<http://localhost:80/>. This setup relies on Caddy as a reverse proxy to route
requests to the appropriate services, and will only work if this is run on a
public-facing server or with appropriate port forwarding.

## Codebase Folder Structure

- `client`: Contains the frontend application code, responsible for the user
  interface and interacting with the backend. This directory includes all
  React components and related assets.
- `server`: Contains the backend application code, handling the logic, APIs,
  and database interactions. It serves requests from the client and processes
  data accordingly.
- `shared`: Contains all shared type definitions that are used by both the
  client and server. This helps maintain consistency and reduces duplication
  of code between the two folders.

## API Routes

The server provides the following REST endpoints: requests are routed to these
endpoints in `server/src/app.ts`.

#### `/api/game`

| Endpoint  | Method | Description                                  |
| --------- | ------ | -------------------------------------------- |
| `/create` | POST   | Create a new game with optional rule options |
| `/list`   | GET    | List all games                               |
| `/:id`    | GET    | Get information about a specific game        |

#### `/api/community`

| Endpoint      | Method | Description                                   |
| ------------- | ------ | --------------------------------------------- |
| `/create`     | POST   | Create a new community                        |
| `/list`       | GET    | List all communities                          |
| `/:id`        | GET    | Get information about a specific community    |
| `/:id/join`   | POST   | Request to join a community                   |
| `/:id/leave`  | POST   | Leave a community                             |
| `/:id/accept` | POST   | Accept a pending join request (owner only)    |
| `/:id/reject` | POST   | Reject a pending join request (owner only)    |
| `/:id/remove` | POST   | Remove a member from a community (owner only) |
| `/:id/chat`   | GET    | Get the community's chat history              |
| `/:id/chat`   | POST   | Post a message to the community chat          |
| `/:id/online` | GET    | Get the list of currently online members      |

#### `/api/lobby`

| Endpoint     | Method | Description                               |
| ------------ | ------ | ----------------------------------------- |
| `/create`    | POST   | Create a new lobby within a community     |
| `/list`      | GET    | List all lobbies                          |
| `/:id`       | GET    | Get information about a specific lobby    |
| `/:id/join`  | POST   | Join a lobby                              |
| `/:id/leave` | POST   | Leave a lobby                             |
| `/:id/kick`  | POST   | Kick a player from a lobby (creator only) |
| `/:id/start` | POST   | Start the game for a lobby (creator only) |

#### `/api/thread`

| Endpoint       | Method | Description                        |
| -------------- | ------ | ---------------------------------- |
| `/create`      | POST   | Create new forum post              |
| `/list`        | GET    | List all forum posts               |
| `/:id`         | GET    | Get information about a forum post |
| `/:id/comment` | POST   | Add a comment to a forum post      |

#### `/api/stats`

| Endpoint                          | Method | Description                                         |
| --------------------------------- | ------ | --------------------------------------------------- |
| `/:username`                      | GET    | Get aggregate stats across all games for a user     |
| `/:username/achievements`         | GET    | Get the list of achievements earned by a user       |
| `/:username/games`                | GET    | Get the list of completed games for a user          |
| `/:username/privacy`              | POST   | Toggle whether a user's stats are private           |
| `/:username/:gameKey`             | GET    | Get per-game stats (ELO, wins, losses, etc.)        |
| `/:username/:gameKey/elo-history` | GET    | Get daily ELO history for a user in a specific game |
| `/:username/:gameKey/time-played` | POST   | Record time spent playing a game                    |

#### `/api/user`

| Endpoint     | Method | Description                            |
| ------------ | ------ | -------------------------------------- |
| `/list`      | POST   | Get details of a list of users         |
| `/login`     | POST   | Validate username/password entry       |
| `/signup`    | POST   | Create a new user                      |
| `/:username` | POST   | Update user's display name or password |
| `/:username` | GET    | Get information about a user           |

#### `/api/leaderboard`

| Endpoint         | Method | Description                        |
| ---------------- | ------ | ---------------------------------- |
| `/`              | GET    | Get snapshot of leaderboard        |
| `/community/:id` | POST   | Get community leaderboard snapshot |

### Websockets

The Socket.io API for event-driven communication between clients and the
server is detailed in `shared/src/socket.types.ts`.

Key socket events include:

| Event                                  | Direction       | Description                                    |
| -------------------------------------- | --------------- | ---------------------------------------------- |
| `chatJoin` / `chatLeave`               | client → server | Subscribe/unsubscribe from a chat channel      |
| `chatSendMessage`                      | client → server | Send a message to a chat                       |
| `gameWatch`                            | client → server | Subscribe to game state updates for a game     |
| `gameJoinAsPlayer`                     | client → server | Join a game as a player                        |
| `gameStart`                            | client → server | Start a game (once enough players have joined) |
| `gameMakeMove`                         | client → server | Submit a move for the current player           |
| `gameAddBots` / `gameRemoveBots`       | client → server | Add or remove bot players                      |
| `communityWatch` / `communityLeave`    | client → server | Subscribe to a community's live updates        |
| `matchmakingJoin` / `matchmakingLeave` | client → server | Join or leave the matchmaking queue            |

## Data Architecture

This web application stores information about users, forum posts, games,
communities, lobbies, and player statistics. The structure of the data can be
described by this diagram:

```mermaid
erDiagram
    Auth {
        string username "unique key"
        userId userId "unique"
        string password ""
    }

    User {
        userId userId "generated key"
        username username "unique"
        string display ""
        Date createdAt ""
    }
    User ||--|| Auth: "User.username"
    Auth ||--|| User: "Auth.userId"

    Thread {
        threadId threadId "generated key"
        string title ""
        string text ""
        Date createdAt ""
        userId createdBy ""
        commentId[] comments ""
    }
    Thread ||--|| User: "Thread.createdBy"
    Thread ||--o{ Comment: "Thread.comments"

    Comment {
        commentId commentId "generated key"
        string text ""
        userId createdBy ""
        Date createdAt ""
        Date editedAt "can be null"
    }
    Comment ||--|| User: "Comment.createdBy"

    Game {
        gameId gameId "generated key"
        GameKey type ""
        unknown state "absent until started"
        boolean done ""
        unknown options "game-specific rule options"
        boolean ranked "true if created via matchmaking"
        chatId chat ""
        userId[] players ""
        Date createdAt ""
        userId createdBy ""
    }
    Game ||--|| Chat: "Game.chat"
    Game ||--|| User: "Game.createdBy"
    Game ||--o{ User: "Game.players"

    Chat {
        chatId chatId "generated key"
        messageId[] messages ""
        MoveLogEntry[] moveLog "in-game move history"
        Date createdAt ""
        communityId communityId "set if community chat"
    }
    Chat ||--o{ Message: "Chat.messages"

    Message {
        messageId messageId "generated key"
        string text ""
        Date createdAt ""
        userId createdBy ""
    }
    Message ||--|| User: "Message.createdBy"

    Community {
        communityId communityId "generated key"
        string name ""
        string description ""
        userId ownerId ""
        userId[] memberIds ""
        userId[] pendingIds "awaiting approval"
        chatId chatId ""
        Date createdAt ""
    }
    Community ||--|| User: "Community.ownerId"
    Community ||--o{ User: "Community.memberIds"
    Community ||--|| Chat: "Community.chatId"

    Lobby {
        lobbyId lobbyId "generated key"
        communityId communityId ""
        userId createdBy ""
        GameKey gameType ""
        number maxPlayers ""
        userId[] playerIds ""
        string status "waiting|in_progress|finished"
        gameId gameId "set after start"
        unknown options "game-specific rule options"
        Date createdAt ""
    }
    Lobby ||--|| Community: "Lobby.communityId"
    Lobby ||--|| User: "Lobby.createdBy"
    Lobby ||--o{ User: "Lobby.playerIds"
    Lobby |o--o| Game: "Lobby.gameId"

    PlayerStats {
        userId userId "references User"
        GameStats byGame "per-game stats map"
        TotalStats totals "cross-game aggregates"
        EloHistory eloHistory "daily ELO snapshots per game"
        boolean statsPrivate ""
        Date lastPlayedAt ""
        Date createdAt ""
    }
    PlayerStats ||--|| User: "PlayerStats.userId"
```

## Games

### Implemented Games

| Key           | Name           | Players | Description                                                                                                                          |
| ------------- | -------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `nim`         | Nim            | 2       | Take 1–3 tokens per turn; the player forced to take the last token loses.                                                            |
| `guess`       | Number Guesser | 2–∞     | All players simultaneously guess a secret number 1–100; closest guess wins.                                                          |
| `crazyEights` | Crazy Eights   | 2–5     | Shed all cards by matching suit or rank; 8s are wild.                                                                                |
| `switch`      | Switch         | 2–4     | Like Crazy Eights with special card effects (2s draw, 8s skip, Jacks, etc.).                                                         |
| `president`   | President      | 3–6     | Multi-round climbing game; earn the President role across 3 rounds to win.                                                           |
| `euchre`      | Euchre         | 4       | Partnership trick-taking game; call trump and reach 10 points to win. Supports `noStickTheDealer` and `initialDealer` options.       |
| `ginRummy`    | Gin Rummy      | 2       | Draw and discard to form melds; knock when deadwood ≤ 10, or go Gin for a bonus. First to 100 wins. Supports `initialDealer` option. |

### Game Options

Some games accept rule options at creation time (passed via the
`POST /api/game/create` body or through the lobby). Currently supported
options:

- **Euchre** (`EuchreOptions`):
  - `noStickTheDealer` — re-deal if all players pass in bidding round 2
    instead of forcing the dealer to call (default `false`)
  - `initialDealer` — which seat (0–3) deals first, or `"random"` for a random
    seat (default: seat 0)
- **Gin Rummy** (`GinRummyOptions`):
  - `initialDealer` — which seat (0 or 1) deals first, or `"random"` (default:
    seat 0)
- **President** (`PresidentOptions`):
  - `twoAsLastCardIsToilet` — playing a 2 as your last card makes you Toilet
    (default `false`)
  - `doubleTrade` — President & Toilet trade 2 cards instead of 1 (default
    `false`)

### Adding a New Game

To create a new game `example`, you need to take the following steps:

- In a new file `shared/src/games/example.types.ts`, define the game's state:
  what gets stored on the server as an `ExampleState`, what gets sent to
  players as an `ExampleView`, and what players send as moves as an
  `ExampleMove`.
- In the existing file `shared/src/game.types.ts`:
  - The `ExampleView` needs to be imported from
    `shared/src/games/example.types.ts`.
  - Everything in `shared/src/games/example.types.ts` file needs be _exported_
    (so it can be used in other files that import `game.types.ts`).
  - The GameKey `example` needs to be added to `zGameKey`, `gamePlayerLimits`,
    and `{ type: 'example'; view: ExampleView }` needs to be added to
    `TaggedGameView`.
- In a new file `server/src/games/example.ts`, the rules of the game, which
  are evaluated in the backend server, need to be added. This file should
  export `exampleLogic` and `exampleGameService`.
- In the existing file `server/src/services/game.service.ts`, the mapping from
  `example` to `exampleGameService` needs to be added to `gameServices`.
- In the existing file `server/src/games/gameObserver.ts`, an observer for
  `example` needs to be added to `gameObservers` (determines win/loss outcomes
  for ELO and stats).
- In the existing file `server/src/games/botMoves.ts`, a bot move generator
  for `example` needs to be added to `botMoveGenerators`.
- In `server/src/initRepository.ts`, add a branch in `seedFakeUsers` to
  generate fake completed games for `example`.
- In a new file `client/src/games/ExampleGame.tsx`, a React component
  `ExampleGame` needs to be defined, which takes
  `GameProps<ExampleView, ExampleMove>` as its props.
- In the existing file `client/src/games/GameDispatch.tsx`, a case statement
  for `'example'` needs to be added.
- In the existing file `client/src/util/consts.ts`, a mapping from `example`
  to the user-facing name for the game needs to be added.
- In the existing file `client/src/components/GamePicker.tsx`, add a
  description for `example` to `gameDescriptions`.
- In the existing file `client/src/components/GameRulesPanel.tsx`, add a
  `case "example":` block returning the rules overview and sections.
