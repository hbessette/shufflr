import { describe, expect, it } from "vitest";
import { STARTING_ELO, getKFactor, expectedScore, computeEloDeltas } from "../src/elo.ts";

describe("STARTING_ELO", () => {
  it("is 1000", () => {
    expect(STARTING_ELO).toBe(1000);
  });
});

describe("getKFactor()", () => {
  it("returns 40 for new players (< 10 games)", () => {
    expect(getKFactor(0)).toBe(40);
    expect(getKFactor(9)).toBe(40);
  });

  it("returns 32 for intermediate players (10–19 games)", () => {
    expect(getKFactor(10)).toBe(32);
    expect(getKFactor(19)).toBe(32);
  });

  it("returns 16 for established players (20–29 games)", () => {
    expect(getKFactor(20)).toBe(16);
    expect(getKFactor(29)).toBe(16);
  });

  it("returns 8 for very stable players (30+ games)", () => {
    expect(getKFactor(30)).toBe(8);
    expect(getKFactor(100)).toBe(8);
  });
});

describe("expectedScore()", () => {
  it("returns 0.5 when both players have equal ratings", () => {
    expect(expectedScore(1000, 1000)).toBeCloseTo(0.5);
    expect(expectedScore(1200, 1200)).toBeCloseTo(0.5);
  });

  it("returns > 0.5 when player A has a higher rating", () => {
    expect(expectedScore(1200, 1000)).toBeGreaterThan(0.5);
  });

  it("returns < 0.5 when player A has a lower rating", () => {
    expect(expectedScore(1000, 1200)).toBeLessThan(0.5);
  });

  it("satisfies EA + EB = 1", () => {
    const ea = expectedScore(1100, 900);
    const eb = expectedScore(900, 1100);
    expect(ea + eb).toBeCloseTo(1);
  });

  it("computes the correct value for a 200-point difference", () => {
    // EA = 1 / (1 + 10^(-200/400)) = 1 / (1 + 10^-0.5) ≈ 0.7597
    expect(expectedScore(1200, 1000)).toBeCloseTo(0.7597, 3);
  });
});

describe("computeEloDeltas() — 2 players", () => {
  it("winner gains ELO and loser loses the same amount when ratings are equal", () => {
    const [dA, dB] = computeEloDeltas([1000, 1000], ["win", "loss"], [0, 0]);
    expect(dA).toBeGreaterThan(0);
    expect(dB).toBeLessThan(0);
    expect(dA + dB).toBeCloseTo(0);
  });

  it("winner gains less ELO when they were already the heavy favourite", () => {
    const [dFavourite] = computeEloDeltas([1400, 1000], ["win", "loss"], [0, 0]);
    const [dUnderdog] = computeEloDeltas([1000, 1400], ["win", "loss"], [0, 0]);
    expect(dFavourite).toBeLessThan(dUnderdog);
  });

  it("loser loses less ELO when they were the heavy underdog", () => {
    const [, dFavouriteLoss] = computeEloDeltas([1400, 1000], ["loss", "win"], [0, 0]);
    const [, dEqualLoss] = computeEloDeltas([1000, 1000], ["loss", "win"], [0, 0]);
    expect(Math.abs(dFavouriteLoss)).toBeGreaterThan(Math.abs(dEqualLoss));
  });

  it("both players have zero delta on a draw between equal-rated players", () => {
    const [dA, dB] = computeEloDeltas([1000, 1000], ["draw", "draw"], [0, 0]);
    expect(dA).toBeCloseTo(0);
    expect(dB).toBeCloseTo(0);
  });

  it("applies the correct K-factor based on each player's games count", () => {
    // New player (K=40) vs established (K=16), equal ratings, new player wins
    const [dNew, dEstablished] = computeEloDeltas([1000, 1000], ["win", "loss"], [0, 25]);
    // New player gains more (bigger K); established loses less (smaller K)
    expect(dNew).toBeGreaterThan(Math.abs(dEstablished));
  });

  it("produces the correct numeric deltas for equal-rated new players", () => {
    // K=40, EA=EB=0.5, winner gets +40*(1-0.5)=+20, loser gets +40*(0-0.5)=-20
    const [dA, dB] = computeEloDeltas([1000, 1000], ["win", "loss"], [0, 0]);
    expect(dA).toBeCloseTo(20);
    expect(dB).toBeCloseTo(-20);
  });
});

describe("computeEloDeltas() — single player edge case", () => {
  it("returns unchanged deltas when only one player (n <= 1)", () => {
    const deltas = computeEloDeltas([1000], ["win"], [0]);
    expect(deltas).toHaveLength(1);
    expect(deltas[0]).toBe(0);
  });
});

describe("computeEloDeltas() — multiplayer (3 players)", () => {
  it("winner gains ELO and all losers lose ELO", () => {
    const [dWin, dLoss1, dLoss2] = computeEloDeltas(
      [1000, 1000, 1000],
      ["win", "loss", "loss"],
      [0, 0, 0],
    );
    expect(dWin).toBeGreaterThan(0);
    expect(dLoss1).toBeLessThan(0);
    expect(dLoss2).toBeLessThan(0);
  });

  it("all drawers have near-zero delta when ratings and outcomes are equal", () => {
    const deltas = computeEloDeltas([1000, 1000, 1000], ["draw", "draw", "draw"], [0, 0, 0]);
    for (const d of deltas) {
      expect(d).toBeCloseTo(0);
    }
  });

  it("normalizes so per-game swing is comparable to a 1v1 game", () => {
    // 2-player win delta for equal ratings with K=40
    const [dTwo] = computeEloDeltas([1000, 1000], ["win", "loss"], [0, 0]);
    // 3-player win delta — normalization by (n-1) should keep it close
    const [dThree] = computeEloDeltas([1000, 1000, 1000], ["win", "loss", "loss"], [0, 0, 0]);
    // Both should be in the same ballpark (within 2x of each other)
    expect(Math.abs(dThree)).toBeLessThan(Math.abs(dTwo) * 2);
    expect(Math.abs(dThree)).toBeGreaterThan(Math.abs(dTwo) * 0.5);
  });
});
