/**
 * Shared card-table presentation constants for shedding games
 */

/** Border color for opponent card backs; matches `.seatNameColor{n} a` in CardTableGame.css. */
export const SEAT_USERNAME_OUTLINE_COLORS = [
  "#0d47a1",
  "#6a1b9a",
  "#2e7d32",
  "#ad1457",
  "#283593",
  "#1565c0",
  "#ef6c00",
  "#00897b",
] as const;

export function seatUsernameOutlineColor(seatIndex: number): string {
  return SEAT_USERNAME_OUTLINE_COLORS[seatIndex % SEAT_USERNAME_OUTLINE_COLORS.length];
}

/** Max face-down backs shown for an opponent; above this, only the numeric total is shown above the stack. */
export const OPPONENT_STACK_MAX_VISIBLE = 8;

export function opponentVisibleBackCount(handCount: number): number {
  return Math.min(Math.max(handCount, 0), OPPONENT_STACK_MAX_VISIBLE);
}
