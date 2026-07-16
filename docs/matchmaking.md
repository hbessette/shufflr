# Matchmaking

Shufflr's matchmaking system pairs players into ranked games based on skill
level. It is composed of two independent pieces: an **ELO rating system** that
measures skill, and a **queue-based matchmaking loop** that uses those ratings
to find fair opponents.

---

## ELO Rating System

### Starting rating

Every new player begins at **1000**. A player with no recorded games for a
particular game type is also treated as 1000 when they first enter the queue
for that game.

### Expected score

Before a game is evaluated, the system calculates how likely each player was
to beat each opponent using the standard ELO formula:

```
EA = 1 / (1 + 10^((Rb - Ra) / 400))
```

`EA` is the probability (0–1) that player A wins against player B. A 400-point
difference corresponds to an expected win rate of roughly 91%.

### K-factor

The K-factor controls how much a single game can move a player's rating. New
players' ratings move faster so they settle at their true skill level quickly;
experienced players' ratings are more stable.

| Games played (before this game) | K-factor |
| ------------------------------- | -------- |
| < 10                            | 40       |
| 10 – 19                         | 32       |
| 20 – 29                         | 16       |
| 30 +                            | 8        |

### Rating update formula

After each game, every player's rating is updated by:

```
R'i = Ri + Ki × (Si − Ei)
```

- `Ri` — rating before the game
- `Ki` — K-factor based on games played
- `Si` — actual score (1 = win, 0.5 = draw, 0 = loss)
- `Ei` — expected score against this opponent

### Multiplayer games

For games with more than two players, the formula is applied to every **pair**
of players. Each player's total delta is the sum of their pairwise
contributions, then divided by `(n − 1)` — the number of opponents. This
normalization keeps the per-game ELO swing consistent regardless of lobby
size.

**Example — 3-player game (player A wins, B draws, C loses):**

1. Compute pairwise deltas for (A, B), (A, C), and (B, C) using each pair's
   expected scores and actual pairwise outcomes.
2. Sum each player's contributions across all pairs.
3. Divide each sum by 2 (n − 1 = 3 − 1).

---

## Matchmaking Queue

### Structure

Each game type maintains its own independent queue, stored as a **max-heap
keyed by ELO**. The highest-rated player in any queue is always at the top,
which lets the matching algorithm efficiently find the best candidates first.

### Joining and leaving

- **Join** (`joinQueue`): the player's current ELO for that game type is
  fetched (falling back to 1000 if they have no history), then a `QueueEntry`
  is inserted into the heap. If the player is already queued for that game,
  the call is a no-op.
- **Leave** (`leaveQueue`): the entry is located by `userId` and removed from
  the heap.
- **Disconnect** (`removeFromAllQueues`): when a socket disconnects, the
  player is removed from every game type's queue simultaneously.

### Player count preference

When joining, a player specifies `requestedPlayers` — the minimum lobby size
they want. Two players can match even if one wants `2+` and the other wants
`3+`, as long as a third player is also present to satisfy the higher minimum.
The algorithm always tries to satisfy the most restrictive preference in the
group.

### The matching loop

`startMatchmakingLoop` fires once at server startup and runs `runMatchmaking`
every **1 second**. Each pass iterates over every game type's queue and
attempts to form one group per game type per tick.

#### ELO window and expansion

Two players are compatible (`canMatch`) when their ELO difference falls within
**at least one** player's current acceptable range. The range starts narrow
and expands the longer a player waits:

```
range = 50 + floor(waitSeconds / 30) × 50
```

| Wait time | Acceptable ELO difference |
| --------- | ------------------------- |
| 0 – 29 s  | ±50                       |
| 30 – 59 s | ±100                      |
| 60 – 89 s | ±150                      |
| …         | …                         |

The more patient player's wider window is used, so a player who has waited 60
seconds can be matched with someone 150 points away even if that opponent just
joined.

#### Group-finding algorithm (`findGroup`)

The algorithm scans the heap's entries in ELO order (highest first) using a
sliding window:

1. Start a window at position `start`, with
   `required = entries[start].requestedPlayers`.
2. Extend the window one position at a time, updating `required` to the
   maximum `requestedPlayers` seen so far.
3. Stop extending once the window size satisfies `required`.
4. If the window is large enough, check that **every pair** in the window
   passes `canMatch`.
5. If all pairs are compatible, remove those players from the heap and return
   the group.
6. Otherwise, advance `start` by one and repeat.

If no compatible group is found in a given tick, all players remain in the
queue and the next tick tries again.

### Game creation

Once a group is found, `createMatch`:

1. Creates a new **ranked** game owned by the first player in the group.
2. Joins all remaining players to the game.
3. Starts the game immediately (no manual start required).
4. Emits a `matchmakingMatched` socket event to each player's socket with the
   new `gameId`.

The client receives `matchmakingMatched` and navigates to the game page
automatically.
