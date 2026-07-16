import {
  OPPONENT_STACK_MAX_VISIBLE,
  opponentVisibleBackCount,
  seatUsernameOutlineColor,
} from "./cardTableUi.ts";

export interface OpponentHandStackProps {
  count: number;
  /** Seat index around the table (same as username color class `seatNameColor${idx % 6}`). */
  seatColorIndex: number;
}

/**
 * Face-down card backs for opponents: slightly overlapping so you can count up to
 * {@link OPPONENT_STACK_MAX_VISIBLE}; larger hands show the total number above.
 */
export default function OpponentHandStack({ count, seatColorIndex }: OpponentHandStackProps) {
  const safe = Math.max(0, count);
  const visible = opponentVisibleBackCount(safe);
  const showTotalAbove = safe > OPPONENT_STACK_MAX_VISIBLE;
  const outline = seatUsernameOutlineColor(seatColorIndex);

  return (
    <div className="opponentHandWrap" data-testid="opponent-hand-stack">
      {showTotalAbove && (
        <div className="opponentHandTotal" data-testid="opponent-hand-total">
          {safe}
        </div>
      )}
      <div className="opponentHandStack" role="img" aria-label={`${safe} cards`}>
        {visible === 0 ? (
          <span className="opponentHandEmpty">—</span>
        ) : (
          Array.from({ length: visible }, (_, i) => (
            <div
              key={i}
              className="opponentCardBack"
              data-testid={`opponent-card-back-${i}`}
              style={{ borderColor: outline }}
              aria-hidden
            />
          ))
        )}
      </div>
    </div>
  );
}
