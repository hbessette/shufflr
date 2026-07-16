import type { PlayerResult } from "./games/gameObserver.ts";

/** All new players start at this rating. */
export const STARTING_ELO = 1000;

/**
 * K-factor thresholds.
 * Each entry means "if gamesPlayed < maxGames, use this K".
 * Entries must be ordered ascending by maxGames.
 * The final fallback K applies once all thresholds are exceeded.
 */
const K_THRESHOLDS: { maxGames: number; k: number }[] = [
  { maxGames: 10, k: 40 }, // New player
  { maxGames: 20, k: 32 }, // Intermediate
  { maxGames: 30, k: 16 }, // Established
];
const K_FLOOR = 8; // Very stable (30+ games)

/**
 * Returns the K-factor for a player based on their total games played.
 *
 * @param gamesPlayed - Number of games the player has completed so far
 */
export function getKFactor(gamesPlayed: number): number {
  for (const { maxGames, k } of K_THRESHOLDS) {
    if (gamesPlayed < maxGames) return k;
  }
  return K_FLOOR;
}

/**
 * Returns the probability that player A beats player B given their ratings.
 *
 * EA = 1 / (1 + 10^((Rb - Ra) / 400))
 *
 * @param ratingA - Player A's current ELO rating
 * @param ratingB - Player B's current ELO rating
 */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
}

/**
 * Maps a pair of outcomes to their head-to-head scores (always summing to 1).
 * win > draw > loss in terms of ranking.
 */
function pairwiseScore(a: PlayerResult, b: PlayerResult): [number, number] {
  if (a === b) return [0.5, 0.5];
  const rank: Record<PlayerResult, number> = { win: 2, draw: 1, loss: 0 };
  return rank[a] > rank[b] ? [1, 0] : [0, 1];
}

/**
 * Computes ELO rating deltas for every player after a game ends.
 *
 * For each pair of players the standard two-player formula is applied, then
 * the individual contributions are summed and divided by (n − 1) so that the
 * total swing stays comparable regardless of how many players participated.
 *
 * R'i = Ri + Ki * (Si − Ei)
 *
 * @param ratings - Each player's current ELO rating, indexed by player position
 * @param outcomes - Each player's result (win / loss / draw)
 * @param gamesCounts - Each player's total games played *before* this game
 * @returns Array of rating deltas (positive = gained, negative = lost) in the
 *          same order as the input arrays
 */
export function computeEloDeltas(
  ratings: number[],
  outcomes: PlayerResult[],
  gamesCounts: number[],
): number[] {
  const n = ratings.length;
  const deltas = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const ea = expectedScore(ratings[i], ratings[j]);
      const eb = 1 - ea;
      const [sa, sb] = pairwiseScore(outcomes[i], outcomes[j]);

      deltas[i] += getKFactor(gamesCounts[i]) * (sa - ea);
      deltas[j] += getKFactor(gamesCounts[j]) * (sb - eb);
    }
  }

  // Normalize: dividing by (n − 1) keeps per-game ELO swings consistent
  // across 2-player and multiplayer games.
  return n > 1 ? deltas.map((d) => d / (n - 1)) : deltas;
}
