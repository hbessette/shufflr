/* eslint-disable no-console */
/**
 * ELO Distribution Simulator
 *
 * Simulates thousands of 2-player games between players with hidden true-skill
 * ratings, then prints a histogram of final ELO values so you can visualize
 * how the rating distribution converges.
 *
 * Run from the server/ directory:
 *   node --import tsx/esm scripts/simulate-elo.ts
 *   npx tsx scripts/simulate-elo.ts
 */

import { computeEloDeltas, expectedScore, STARTING_ELO } from "../src/elo.ts";

// ─── Simulation parameters ────────────────────────────────────────────────────

/** Total number of players in the simulation. */
const NUM_PLAYERS = 200;

/**
 * Total games played. Players are selected randomly each game, so some will
 * naturally accumulate many games while others play fewer.
 */
const NUM_GAMES = 8000;

/**
 * Standard deviation of the hidden true-skill distribution (centered on 1000).
 * A larger value means more spread between the strongest and weakest players,
 * which in turn produces a wider final ELO distribution.
 */
const TRUE_SKILL_STDDEV = 300;

/** Width of each histogram bar in characters. */
const BAR_WIDTH = 50;

/** Number of buckets in the histogram. */
const NUM_BUCKETS = 24;

// ─── Types ────────────────────────────────────────────────────────────────────

interface SimPlayer {
  id: number;
  /** Hidden rating used only to decide who wins each game. */
  trueSkill: number;
  /** Tracked ELO rating (starts at STARTING_ELO for everyone). */
  elo: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

/** Box-Muller transform: samples from N(mean, stddev). */
function randomNormal(mean: number, stddev: number): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return mean + stddev * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stddev(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / values.length);
}

/** Pearson correlation coefficient between two same-length arrays. */
function pearsonR(xs: number[], ys: number[]): number {
  const mx = mean(xs);
  const my = mean(ys);
  const num = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
  const den = Math.sqrt(
    xs.reduce((a, x) => a + (x - mx) ** 2, 0) * ys.reduce((a, y) => a + (y - my) ** 2, 0),
  );
  return den === 0 ? 0 : num / den;
}

// ─── Core simulation ──────────────────────────────────────────────────────────

function createPlayers(): SimPlayer[] {
  return Array.from({ length: NUM_PLAYERS }, (_, id) => ({
    id,
    trueSkill: randomNormal(1000, TRUE_SKILL_STDDEV),
    elo: STARTING_ELO,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
  }));
}

function playGame(a: SimPlayer, b: SimPlayer): void {
  const aWinProb = expectedScore(a.trueSkill, b.trueSkill);
  const aWins = Math.random() < aWinProb;

  const outcomes: ["win", "loss"] | ["loss", "win"] = aWins ? ["win", "loss"] : ["loss", "win"];

  const [dA, dB] = computeEloDeltas([a.elo, b.elo], outcomes, [a.gamesPlayed, b.gamesPlayed]);

  a.elo = Math.round(a.elo + dA);
  b.elo = Math.round(b.elo + dB);
  a.gamesPlayed++;
  b.gamesPlayed++;

  if (aWins) {
    a.wins++;
    b.losses++;
  } else {
    a.losses++;
    b.wins++;
  }
}

function runSimulation(players: SimPlayer[]): void {
  for (let g = 0; g < NUM_GAMES; g++) {
    // Pick two distinct players at random
    const i = Math.floor(Math.random() * players.length);
    let j = Math.floor(Math.random() * (players.length - 1));
    if (j >= i) j++;
    playGame(players[i], players[j]);
  }
}

// ─── Output ───────────────────────────────────────────────────────────────────

function printHistogram(label: string, values: number[]): void {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const bucketSize = (hi - lo) / NUM_BUCKETS;
  const counts = new Array<number>(NUM_BUCKETS).fill(0);

  for (const v of values) {
    const b = Math.min(Math.floor((v - lo) / bucketSize), NUM_BUCKETS - 1);
    counts[b]++;
  }

  const maxCount = Math.max(...counts);

  console.log(`\n  ${label}`);
  console.log("  " + "─".repeat(BAR_WIDTH + 22));

  for (let i = 0; i < NUM_BUCKETS; i++) {
    const bucketLo = lo + i * bucketSize;
    const bucketHi = bucketLo + bucketSize;
    const barLen = Math.round((counts[i] / maxCount) * BAR_WIDTH);
    const bar = "█".repeat(barLen);
    const loStr = bucketLo.toFixed(0).padStart(5);
    const hiStr = bucketHi.toFixed(0).padEnd(5);
    const countStr = String(counts[i]).padStart(3);
    console.log(`  ${loStr} – ${hiStr} │ ${bar.padEnd(BAR_WIDTH)} ${countStr}`);
  }
}

function printGameCountHistogram(players: SimPlayer[]): void {
  const counts = players.map((p) => p.gamesPlayed);
  const lo = Math.min(...counts);
  const hi = Math.max(...counts);
  const bucketSize = Math.max(1, Math.ceil((hi - lo) / NUM_BUCKETS));
  const numBuckets = Math.ceil((hi - lo + 1) / bucketSize);
  const buckets = new Array<number>(numBuckets).fill(0);

  for (const c of counts) {
    buckets[Math.floor((c - lo) / bucketSize)]++;
  }

  const maxCount = Math.max(...buckets);

  console.log("\n  Games Played per Player");
  console.log("  " + "─".repeat(BAR_WIDTH + 22));

  for (let i = 0; i < numBuckets; i++) {
    const bucketLo = lo + i * bucketSize;
    const bucketHi = bucketLo + bucketSize - 1;
    const barLen = Math.round((buckets[i] / maxCount) * BAR_WIDTH);
    const bar = "█".repeat(barLen);
    const loStr = String(bucketLo).padStart(3);
    const hiStr = String(bucketHi).padEnd(3);
    const countStr = String(buckets[i]).padStart(3);
    console.log(`  ${loStr} – ${hiStr}   │ ${bar.padEnd(BAR_WIDTH)} ${countStr}`);
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

const PLAYERS = createPlayers();

console.log("═".repeat(BAR_WIDTH + 28));
console.log(`  ELO Simulation`);
console.log(
  `  ${NUM_PLAYERS} players · ${NUM_GAMES.toLocaleString()} games · true-skill σ = ${TRUE_SKILL_STDDEV}`,
);
console.log("═".repeat(BAR_WIDTH + 28));

runSimulation(PLAYERS);

const ELOS = PLAYERS.map((p) => p.elo);
const TRUESKILLS = PLAYERS.map((p) => p.trueSkill);
const GAMECOUNTS = PLAYERS.map((p) => p.gamesPlayed);

// Summary stats
console.log("\n  Summary");
console.log("  " + "─".repeat(40));
console.log(`  Players simulated  : ${NUM_PLAYERS}`);
console.log(`  Total games played : ${NUM_GAMES.toLocaleString()}`);
console.log(`  Avg games / player : ${mean(GAMECOUNTS).toFixed(1)}`);
console.log(`  ELO mean           : ${mean(ELOS).toFixed(1)}  (target: ${STARTING_ELO})`);
console.log(`  ELO std dev        : ${stddev(ELOS).toFixed(1)}`);
console.log(`  ELO min / max      : ${Math.min(...ELOS)} / ${Math.max(...ELOS)}`);
console.log(`  True skill σ       : ${stddev(TRUESKILLS).toFixed(1)}`);
console.log(`  ELO ↔ true-skill r : ${pearsonR(ELOS, TRUESKILLS).toFixed(3)}  (1.0 = perfect)`);

// Histograms
printHistogram("Final ELO Distribution", ELOS);
printGameCountHistogram(PLAYERS);

// Top / bottom 10
const RANKED = [...PLAYERS].sort((a, b) => b.elo - a.elo);
console.log("\n  Top 10 players");
console.log("  " + "─".repeat(55));
console.log("  Rank  ELO    True Skill  Games  W    L");
for (const p of RANKED.slice(0, 10)) {
  console.log(
    `  ${String(RANKED.indexOf(p) + 1).padStart(4)}  ${String(p.elo).padStart(5)}` +
      `  ${p.trueSkill.toFixed(0).padStart(10)}  ${String(p.gamesPlayed).padStart(5)}` +
      `  ${String(p.wins).padStart(3)}  ${String(p.losses).padStart(3)}`,
  );
}
console.log("\n  Bottom 10 players");
console.log("  " + "─".repeat(55));
console.log("  Rank  ELO    True Skill  Games  W    L");
for (const p of RANKED.slice(-10).reverse()) {
  console.log(
    `  ${String(RANKED.indexOf(p) + 1).padStart(4)}  ${String(p.elo).padStart(5)}` +
      `  ${p.trueSkill.toFixed(0).padStart(10)}  ${String(p.gamesPlayed).padStart(5)}` +
      `  ${String(p.wins).padStart(3)}  ${String(p.losses).padStart(3)}`,
  );
}

console.log("\n" + "═".repeat(BAR_WIDTH + 28));
