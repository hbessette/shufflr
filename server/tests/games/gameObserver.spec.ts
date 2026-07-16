import { describe, expect, it } from "vitest";
import { gameObservers } from "../../src/games/gameObserver.ts";

const PLAYERS = ["p0", "p1"];
const THREE = ["p0", "p1", "p2"];
const FOUR = ["p0", "p1", "p2", "p3"];
const FIVE = ["p0", "p1", "p2", "p3", "p4"];

describe("Nim observer determineOutcomes()", () => {
  it("marks the last mover as the loser and the other player as the winner", () => {
    // Player 0 took the last token
    expect(gameObservers.nim.determineOutcomes({}, PLAYERS, 0)).toStrictEqual(["loss", "win"]);
    // Player 1 took the last token
    expect(gameObservers.nim.determineOutcomes({}, PLAYERS, 1)).toStrictEqual(["win", "loss"]);
  });
});

describe("Guess observer determineOutcomes()", () => {
  it("awards the win to the single closest guesser", () => {
    // secret=50, p0 guesses 49 (diff 1), p1 guesses 60 (diff 10) → p0 wins
    const state = { secret: 50, guesses: [49, 60] };
    expect(gameObservers.guess.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "win",
      "loss",
    ]);
  });

  it("gives a draw when multiple players tie for closest", () => {
    // secret=50, p0 guesses 45 (diff 5), p1 guesses 55 (diff 5) → draw
    const state = { secret: 50, guesses: [45, 55] };
    expect(gameObservers.guess.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "draw",
      "draw",
    ]);
  });

  it("gives a draw to tied winners and a loss to the remaining players", () => {
    const threePlayers = ["p0", "p1", "p2"];
    // secret=10, p0 guesses 8 (diff 2), p1 guesses 12 (diff 2), p2 guesses 20 (diff 10)
    const state = { secret: 10, guesses: [8, 12, 20] };
    expect(gameObservers.guess.determineOutcomes(state, threePlayers, -1)).toStrictEqual([
      "draw",
      "draw",
      "loss",
    ]);
  });

  it("awards a solo win when all other players are further away", () => {
    const threePlayers = ["p0", "p1", "p2"];
    // secret=10, p0 guesses 11 (diff 1), p1 guesses 5 (diff 5), p2 guesses 20 (diff 10)
    const state = { secret: 10, guesses: [11, 5, 20] };
    expect(gameObservers.guess.determineOutcomes(state, threePlayers, -1)).toStrictEqual([
      "win",
      "loss",
      "loss",
    ]);
  });
});

// ─── Nim observer ─────────────────────────────────────────────────────────────

describe("Nim observer — additional cases", () => {
  it("works with three players: only the last mover loses", () => {
    expect(gameObservers.nim.determineOutcomes({}, THREE, 0)).toStrictEqual(["loss", "win", "win"]);
    expect(gameObservers.nim.determineOutcomes({}, THREE, 2)).toStrictEqual(["win", "win", "loss"]);
  });

  it("works with four players: only the last mover loses", () => {
    expect(gameObservers.nim.determineOutcomes({}, FOUR, 1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "win",
    ]);
  });

  it("ignores the state entirely (state is irrelevant for nim outcomes)", () => {
    const result = gameObservers.nim.determineOutcomes({ remaining: 0, nextPlayer: 0 }, PLAYERS, 0);
    expect(result).toStrictEqual(["loss", "win"]);
  });
});

// ─── Guess observer — additional cases ───────────────────────────────────────

describe("Guess observer — additional cases", () => {
  it("a null (unanswered) guess is treated as guessing 0", () => {
    // secret=50: p0 null→diff 50, p1 guesses 49→diff 1; p1 wins
    const state = { secret: 50, guesses: [null, 49] };
    expect(gameObservers.guess.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "loss",
      "win",
    ]);
  });

  it("null guess wins when secret is 0 (null treated as 0, diff = 0)", () => {
    // secret=0: p0 null→diff 0, p1 guesses 5→diff 5; p0 wins
    const state = { secret: 0, guesses: [null, 5] };
    expect(gameObservers.guess.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "win",
      "loss",
    ]);
  });

  it("all null guesses produce a draw (all equidistant from secret)", () => {
    const state = { secret: 10, guesses: [null, null] };
    expect(gameObservers.guess.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "draw",
      "draw",
    ]);
  });

  it("an exact guess (diff = 0) beats all other guesses", () => {
    const state = { secret: 42, guesses: [42, 43] };
    expect(gameObservers.guess.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "win",
      "loss",
    ]);
  });

  it("all guesses equidistant from the secret are all draws", () => {
    // secret=10, p0=5 (diff 5), p1=15 (diff 5), p2=10 (diff 0) — p2 wins alone
    const state = { secret: 10, guesses: [5, 15, 10] };
    expect(gameObservers.guess.determineOutcomes(state, THREE, -1)).toStrictEqual([
      "loss",
      "loss",
      "win",
    ]);
  });

  it("handles all four players with mixed distances", () => {
    // secret=100, diffs: 0, 10, 10, 50
    const state = { secret: 100, guesses: [100, 90, 110, 50] };
    expect(gameObservers.guess.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "loss",
      "loss",
    ]);
  });
});

// ─── CrazyEights observer ─────────────────────────────────────────────────────

describe("CrazyEights observer determineOutcomes()", () => {
  const baseState = {
    hands: [],
    drawPile: [],
    discardPile: [],
    currentPlayer: 0,
    activeSuit: "spades" as const,
  };

  it("player 0 wins when winner = 0", () => {
    expect(
      gameObservers.crazyEights.determineOutcomes({ ...baseState, winner: 0 }, PLAYERS, 0),
    ).toStrictEqual(["win", "loss"]);
  });

  it("player 1 wins when winner = 1", () => {
    expect(
      gameObservers.crazyEights.determineOutcomes({ ...baseState, winner: 1 }, PLAYERS, 1),
    ).toStrictEqual(["loss", "win"]);
  });

  it("correct player wins in a four-player game", () => {
    expect(
      gameObservers.crazyEights.determineOutcomes({ ...baseState, winner: 2 }, FOUR, 2),
    ).toStrictEqual(["loss", "loss", "win", "loss"]);
  });

  it("all other players lose when one player wins", () => {
    const result = gameObservers.crazyEights.determineOutcomes(
      { ...baseState, winner: 3 },
      FOUR,
      3,
    );
    expect(result.filter((r) => r === "win")).toHaveLength(1);
    expect(result.filter((r) => r === "loss")).toHaveLength(3);
  });
});

// ─── Switch observer ──────────────────────────────────────────────────────────

describe("Switch observer determineOutcomes()", () => {
  const baseState = {
    hands: [],
    drawPile: [],
    discardPile: [],
    currentPlayer: 0,
    activeSuit: "hearts" as const,
    direction: 1 as const,
  };

  it("player 0 wins when winner = 0", () => {
    expect(
      gameObservers.switch.determineOutcomes({ ...baseState, winner: 0 }, PLAYERS, 0),
    ).toStrictEqual(["win", "loss"]);
  });

  it("player 1 wins when winner = 1", () => {
    expect(
      gameObservers.switch.determineOutcomes({ ...baseState, winner: 1 }, PLAYERS, 1),
    ).toStrictEqual(["loss", "win"]);
  });

  it("correct player wins in a four-player game", () => {
    expect(
      gameObservers.switch.determineOutcomes({ ...baseState, winner: 1 }, FOUR, 1),
    ).toStrictEqual(["loss", "win", "loss", "loss"]);
  });

  it("all other players lose when the winner is the last player", () => {
    const result = gameObservers.switch.determineOutcomes({ ...baseState, winner: 3 }, FOUR, 3);
    expect(result).toStrictEqual(["loss", "loss", "loss", "win"]);
  });
});

// ─── President observer ───────────────────────────────────────────────────────

describe("President observer determineOutcomes()", () => {
  it("only the player with the president role wins", () => {
    const roles = ["president", "vicePresident"] as const;
    const state = { roles, phase: "finished" as const };
    expect(gameObservers.president.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "win",
      "loss",
    ]);
  });

  it("works across all five roles — only president wins", () => {
    const roles = ["viceToilet", "toilet", "middler", "vicePresident", "president"] as const;
    const state = { roles, phase: "finished" as const };
    expect(gameObservers.president.determineOutcomes(state, FIVE, -1)).toStrictEqual([
      "loss",
      "loss",
      "loss",
      "loss",
      "win",
    ]);
  });

  it("all players lose when roles is null (round 0 — no roles yet)", () => {
    const state = { roles: null, phase: "playing" as const };
    expect(gameObservers.president.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "loss",
      "loss",
    ]);
  });

  it("president at index 0 in a four-player game wins", () => {
    const roles = ["president", "vicePresident", "viceToilet", "toilet"] as const;
    const state = { roles, phase: "finished" as const };
    expect(gameObservers.president.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "loss",
      "loss",
    ]);
  });
});

// ─── Euchre observer ──────────────────────────────────────────────────────────

describe("Euchre observer determineOutcomes()", () => {
  const baseState = {
    phase: "finished" as const,
    hands: [[], [], [], []],
    dealer: 0,
    currentPlayer: 0,
    upCard: null,
    trump: null,
    maker: null,
    tricks: [[], [], [], []],
    tricksTaken: [0, 0, 0, 0],
    currentTrick: [],
    leadPlayer: 0,
  };

  it("team 0 (players 0 and 2) wins when scores[0] > scores[1]", () => {
    const state = { ...baseState, scores: [10, 5] as [number, number] };
    expect(gameObservers.euchre.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "loss",
    ]);
  });

  it("team 1 (players 1 and 3) wins when scores[1] > scores[0]", () => {
    const state = { ...baseState, scores: [3, 10] as [number, number] };
    expect(gameObservers.euchre.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "loss",
      "win",
      "loss",
      "win",
    ]);
  });

  it("team 0 wins on a tie (scores[0] >= scores[1] favours team 0)", () => {
    const state = { ...baseState, scores: [10, 10] as [number, number] };
    expect(gameObservers.euchre.determineOutcomes(state, FOUR, -1)).toStrictEqual([
      "win",
      "loss",
      "win",
      "loss",
    ]);
  });

  it("team assignment is purely index-based: even = team 0, odd = team 1", () => {
    const state = { ...baseState, scores: [10, 0] as [number, number] };
    const result = gameObservers.euchre.determineOutcomes(state, FOUR, -1);
    // p0 (idx 0, team 0) win, p1 (idx 1, team 1) loss, p2 (idx 2, team 0) win, p3 (idx 3, team 1) loss
    expect(result[0]).toBe("win");
    expect(result[1]).toBe("loss");
    expect(result[2]).toBe("win");
    expect(result[3]).toBe("loss");
  });
});

// ─── Gin Rummy observer ───────────────────────────────────────────────────────

describe("Gin Rummy observer determineOutcomes()", () => {
  const baseState = {
    phase: "finished" as const,
    hands: [[], []],
    drawPile: [],
    discardPile: [],
    currentPlayer: 0,
    dealer: 0,
    drewFromDiscard: false,
  };

  it("player 0 wins when scores[0] > scores[1]", () => {
    const state = { ...baseState, scores: [100, 50] as [number, number] };
    expect(gameObservers.ginRummy.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "win",
      "loss",
    ]);
  });

  it("player 1 wins when scores[1] > scores[0]", () => {
    const state = { ...baseState, scores: [40, 100] as [number, number] };
    expect(gameObservers.ginRummy.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "loss",
      "win",
    ]);
  });

  it("draw when both scores are equal", () => {
    const state = { ...baseState, scores: [100, 100] as [number, number] };
    expect(gameObservers.ginRummy.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "draw",
      "draw",
    ]);
  });

  it("draw when both scores are equal at zero", () => {
    const state = { ...baseState, scores: [0, 0] as [number, number] };
    expect(gameObservers.ginRummy.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "draw",
      "draw",
    ]);
  });

  it("player 0 wins when only player 0 reaches 100", () => {
    const state = { ...baseState, scores: [100, 99] as [number, number] };
    expect(gameObservers.ginRummy.determineOutcomes(state, PLAYERS, -1)).toStrictEqual([
      "win",
      "loss",
    ]);
  });
});
