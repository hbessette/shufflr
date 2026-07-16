/* eslint @typescript-eslint/no-explicit-any: "off" */
// GameObserver<State> is the typed interface for authoring observers.
// ErasedGameObserver is the type-erased version stored in the registry,
// using `any` for the state — the same pattern as GameLogic / GameServicer.

import type {
  CrazyEightsState,
  EuchreState,
  GameKey,
  GinRummyState,
  GuessState,
  NimState,
  PinochleState,
  PresidentState,
  SpadesState,
  SwitchState,
} from "@shufflr/shared";

/**
 * The result for a single player at the end of a game.
 */
export type PlayerResult = "win" | "loss" | "draw";

/**
 * Typed observer interface — implement this for each game.
 * State is the concrete game state type the observer understands.
 */
export interface GameObserver<State> {
  /**
   * @param finalState - The final game state, typed to this game's state shape
   * @param players - Ordered array of player user IDs
   * @param lastMoverIndex - Player index who made the decisive last move
   * @returns One PlayerResult per player, in the same order as `players`
   */
  determineOutcomes: (
    finalState: State,
    players: string[],
    lastMoverIndex: number,
  ) => PlayerResult[];
}

/**
 * Type-erased version of GameObserver for use in the registry.
 * Uses `any` for the state so the registry can hold observers for all game
 * types without requiring a union. Mirrors the GameServicer pattern.
 */
export type ErasedGameObserver = GameObserver<any>;

/**
 * Nim observer: the player who takes the last token loses; the other wins.
 */
const nimObserver: GameObserver<NimState> = {
  determineOutcomes: (_state, players, lastMoverIndex) =>
    players.map((_, i) => (i === lastMoverIndex ? "loss" : "win")),
};

/**
 * Guess observer: the player(s) whose guess is closest to the secret win.
 * If multiple players are equally close they all draw; everyone else loses.
 * Null guesses (unanswered) are treated as maximally wrong.
 */
const guessObserver: GameObserver<GuessState> = {
  determineOutcomes: ({ secret, guesses }, players) => {
    const diffs = guesses.map((g) => Math.abs((g ?? 0) - secret));
    const minDiff = Math.min(...diffs);
    const winnerCount = diffs.filter((d) => d === minDiff).length;
    return players.map((_, i) => {
      if (diffs[i] !== minDiff) return "loss";
      return winnerCount > 1 ? "draw" : "win";
    });
  },
};

const crazyEightsObserver: GameObserver<CrazyEightsState> = {
  determineOutcomes: (state, players) =>
    players.map((_, i) => (i === state.winner ? "win" : "loss")),
};

/**
 * Registry mapping every game type to its outcome observer.
 * Add a new entry here when a new game type is introduced.
 */
const switchObserver: GameObserver<SwitchState> = {
  determineOutcomes: (state, players) =>
    players.map((_, i) => (i === state.winner ? "win" : "loss")),
};

/**
 * President observer: final game winner is the player with President role.
 * Final roles are stored in state.roles after the last round completes.
 */
const presidentObserver: GameObserver<PresidentState> = {
  determineOutcomes: (state, players) =>
    players.map((_, i) => {
      const role = state.roles?.[i];
      return role === "president" ? "win" : "loss";
    }),
};

/**
 * Euchre observer: players on the team with score >= 10 win; their opponents lose.
 */
const euchreObserver: GameObserver<EuchreState> = {
  determineOutcomes: (state, players) =>
    players.map((_, i) => {
      const team = i % 2 === 0 ? 0 : 1;
      const winTeam = state.scores[0] >= state.scores[1] ? 0 : 1;
      return team === winTeam ? "win" : "loss";
    }),
};

/**
 * Pinochle observer: team with higher score wins (partnership game, P0+P2 vs P1+P3).
 */
const pinochleObserver: GameObserver<PinochleState> = {
  determineOutcomes: (state, players) =>
    players.map((_, i) => {
      const team = i % 2 === 0 ? 0 : 1;
      const winTeam = state.scores[0] >= state.scores[1] ? 0 : 1;
      return team === winTeam ? "win" : "loss";
    }),
};

/* Spades observer: players on the team with the higher score win.
 * Team 0 = players 0 & 2, Team 1 = players 1 & 3.
 */
const spadesObserver: GameObserver<SpadesState> = {
  determineOutcomes: (state, players) => {
    const winTeam = state.scores[0] >= state.scores[1] ? 0 : 1;
    return players.map((_, i) => {
      const team = i % 2 === 0 ? 0 : 1;
      return team === winTeam ? "win" : "loss";
    });
  },
};

/**
 * Gin Rummy observer: the player with the higher score wins.
 * In the event of a tie (both hit 100 simultaneously), it's a draw.
 */
const ginRummyObserver: GameObserver<GinRummyState> = {
  determineOutcomes: (state, players) =>
    players.map((_, i) => {
      if (state.scores[0] === state.scores[1]) return "draw";
      const winIdx = state.scores[0] > state.scores[1] ? 0 : 1;
      return i === winIdx ? "win" : "loss";
    }),
};

export const gameObservers: Record<GameKey, ErasedGameObserver> = {
  nim: nimObserver,
  guess: guessObserver,
  crazyEights: crazyEightsObserver,
  switch: switchObserver,
  president: presidentObserver,
  euchre: euchreObserver,
  pinochle: pinochleObserver,
  spades: spadesObserver,
  ginRummy: ginRummyObserver,
};
