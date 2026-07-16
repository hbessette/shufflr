# Card Game Implementation Guide

This document describes the building blocks available when implementing a new
card game in this codebase. See `README.md` at the project root for the full
checklist of files to create or edit.

---

## Core Types (`@shufflr/shared`)

### `PlayingCard`

```typescript
interface PlayingCard {
  suit: CardSuit; // "clubs" | "diamonds" | "hearts" | "spades" | "joker"
  rank: CardRank; // "A" | "2"–"10" | "J" | "Q" | "K" | "JOKER"
}
```

Cards are plain value objects — they are never mutated, only replaced.

### `CardSuit` / `StandardCardSuit`

`StandardCardSuit` excludes `"joker"`. Most games only need standard suits.
Use `zStandardCardSuit` when validating suit choices in moves.

### `STANDARD_SUITS` / `STANDARD_RANKS`

Ordered constant arrays of all standard suits and ranks. Useful for iterating
during deck construction or UI rendering.

### `SheddingMove`

A shared move type for shedding-style games (Crazy Eights, Switch, etc.):

```typescript
type SheddingMove =
  | { type: "playCard"; handIndex: number; declaredSuit?: StandardCardSuit }
  | { type: "draw" };
```

Import `zSheddingMove` to validate it. Reuse this in any game where players
either play a card or draw.

---

## Card Game Utilities (`./cardGameLogic.ts`)

All functions are pure and return new arrays — they never mutate their inputs.

### `shuffle<T>(items: readonly T[]): T[]`

Fisher-Yates shuffle. Works on any array, not just cards.

```typescript
const deck = shuffle(buildDeck());
const reordered = shuffle(someArray);
```

### `buildDeck(): PlayingCard[]`

Builds and returns a shuffled standard 52-card deck (no jokers).

```typescript
const deck = buildDeck();

// Multiple decks (e.g. Crazy Eights multi-deck option):
const combined: PlayingCard[] = [];
for (let i = 0; i < deckCount; i++) combined.push(...buildDeck());
const pile = shuffle(combined);
```

`buildDeck` already shuffles internally, but reshuffling after combining
multiple decks ensures thorough mixing.

### `drawTopCard(drawPile): { card, nextDrawPile } | null`

Pops the top card (last element) from a draw pile. Returns `null` if the pile
is empty. Does not modify the original array.

```typescript
const result = drawTopCard(state.drawPile);
if (result) {
  const { card, nextDrawPile } = result;
}
```

Piles are modelled with the "top" at the end of the array (index
`length - 1`).

### `drawN(n, hand, drawPile, discardPile): { hand, drawPile, discardPile }`

Draws exactly `n` cards into a hand, automatically reshuffling the discard
pile (minus the top card) back into the draw pile if it runs dry. Stops early
only if both piles are truly exhausted.

```typescript
const result = drawN(
  1,
  state.hands[playerIndex],
  state.drawPile,
  state.discardPile,
);
// result.hand, result.drawPile, result.discardPile are all new arrays
```

Use this for any draw mechanic that needs automatic reshuffle behaviour.

### `removeCardByHandIndex(hand, handIndex): { card, nextHand } | null`

Removes one card from a hand by its index. Returns `null` if the index is out
of range. Safe to use directly against an unvalidated `handIndex` from a move
payload.

```typescript
const removed = removeCardByHandIndex(
  state.hands[playerIndex],
  move.handIndex,
);
if (!removed) return null; // invalid move
const { card, nextHand } = removed;
```

### `removeCardsByIndices(hand, indices): { cards, nextHand } | null`

Removes multiple cards by index in one call. Returns `null` if any index is
out of range or if there are duplicates.

```typescript
const removed = removeCardsByIndices(hand, move.handIndices);
if (!removed) return null;
const { cards, nextHand } = removed;
```

Useful for games where a player plays a trick or multiple cards
simultaneously.

### `flipStartCard(pile, isSpecial): { topCard, drawPile }`

Used during game setup when the first discard must not be a special card (e.g.
an 8 in Crazy Eights). Peeks at the top of the pile; if the card matches
`isSpecial`, it is buried back into the pile and the next card is tried.
Returns the first non-special card as `topCard` and the remaining pile as
`drawPile`.

```typescript
const { topCard, drawPile } = flipStartCard(pile, (c) => c.rank === "8");
return {
  discardPile: [topCard],
  drawPile,
  // ...
};
```

---

## The `GameLogic` Interface (`./gameLogic.ts`)

Every game implements `GameLogic<State, View>` and wraps it in a
`GameService`:

```typescript
export const myGameLogic: GameLogic<MyState, MyView> = {
  minPlayers: 2,
  maxPlayers: 4,     // null = unlimited

  start(numPlayers, rawOptions) { ... },
  update(state, movePayload, playerIndex) { ... },
  isDone(state) { ... },
  viewAs(state, playerIndex) { ... },   // playerIndex -1 = watcher
  tagView(view) { return { type: "myGame", view }; },
  describeMove(prevState, newState, movePayload, playerIndex) { ... },
};

export const myGameService = new GameService(myGameLogic);
```

### `start(numPlayers, rawOptions?): State`

Creates the initial game state. `rawOptions` is whatever was stored in the
game record at creation time (may be undefined). Always validate options
defensively:

```typescript
start(numPlayers, rawOptions) {
  const parsed = zMyGameOptions.safeParse(rawOptions);
  const options = parsed.success ? parsed.data : myGameDefaultOptions;
  // ...
}
```

### `update(state, movePayload, playerIndex): State | null`

Applies a move. Return `null` for any invalid move — the server will reject it
and the game state will not change. Always validate the move payload with Zod
before trusting its fields:

```typescript
update(state, movePayload, playerIndex) {
  const parsed = zMyGameMove.safeParse(movePayload);
  if (!parsed.success) return null;
  if (playerIndex !== state.currentPlayer) return null;
  // ...
}
```

### `isDone(state): boolean`

Returns `true` when the game is over. Called after every `update`.

### `viewAs(state, playerIndex): View`

Produces a player-specific view of the state. `playerIndex === -1` means a
spectator — return a view with no hidden information (or omit hands entirely).
Private information like other players' hole cards must never appear in a
player's view.

### `describeMove(prevState, newState, movePayload, playerIndex): string`

Returns the **suffix** of a move log message. The caller prepends the player's
display name. For example, returning `" played A of spades"` results in
`"Alice played A of spades"`.

---

## Game Options Pattern

Define options in `shared/src/games/myGame.types.ts`:

```typescript
export interface MyGameOptions {
  someOption: boolean;
}

export const zMyGameOptions = z.object({
  someOption: z.boolean(),
});

export const myGameDefaultOptions: MyGameOptions = {
  someOption: false,
};
```

Export everything from `shared/src/game.types.ts` with
`export * from "./games/myGame.types.ts"`.

In `start()`, always fall back to defaults if options are missing or malformed
(games created before options were added won't have them).

---

## Game Observer (`./gameObserver.ts`)

The observer determines win/loss/draw outcomes for ELO tracking. Add one entry
per game to the `gameObservers` registry. It only runs for ranked games with
no bots.

```typescript
const myGameObserver: GameObserver<MyState> = {
  determineOutcomes(finalState, players, lastMoverIndex) {
    return players.map((_, i) => {
      if (i === finalState.winner) return "win";
      return "loss";
    });
  },
};
```

For team games, use `i % 2` to assign players to teams (seats 0 & 2 are team
0, seats 1 & 3 are team 1 — this is the convention used by Euchre, Pinochle,
and Spades).

---

## Bot Move Generator (`./botMoves.ts`)

Add an entry to `botMoveGenerators` so AI opponents can play your game. The
function receives the raw game state and returns a valid (or at least
plausible) move payload.

```typescript
function myGameBotMove(state: MyState): unknown {
  // Pick a random valid hand index, or fall back to drawing
  const playable = state.hands[state.currentPlayer]
    .map((_, i) => i)
    .filter((i) => isValidPlay(state, i));
  if (playable.length === 0) return { type: "draw" };
  return { type: "playCard", handIndex: pick(playable) };
}
```

Bots do not need to play perfectly — a greedy or random strategy is sufficient
for practice games.

---

## State Design Conventions

These conventions are followed by all existing card games and are expected by
the infrastructure:

| Convention                           | Detail                                                                            |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| **`currentPlayer: number`**          | Index of the player whose turn it is. Used by `runBotMoves` to find the next bot. |
| **Pile = array, top = last element** | `pile[pile.length - 1]` is the top card. All helpers follow this.                 |
| **Hands = `PlayingCard[][]`**        | `state.hands[playerIndex]` is that player's hand. Index matches seat order.       |
| **Immutable updates**                | Return new arrays/objects; never mutate the state passed into `update`.           |
| **`winner: number \| null`**         | For single-winner games, `null` means in progress.                                |
| **`phase: "..." \| "finished"`**     | For multi-phase games, use a `phase` field; `"finished"` signals game end.        |

The `isDone` check and the `gameRematched` socket event both rely on the
server knowing the game is done — make sure `isDone` returns `true` reliably
once the terminal state is reached.
