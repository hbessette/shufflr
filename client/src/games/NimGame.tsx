import "./SimpleGame.css";
import type { NimMove, NimView } from "@shufflr/shared";
import type { GameProps } from "../util/types.ts";

export default function NimGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<NimView, NimMove>) {
  const disabled = userPlayerIndex !== view.nextPlayer;

  function playerDisplay(index: number) {
    return index === userPlayerIndex ? "you" : players[index].display;
  }

  function playerPoss(index: number) {
    return index === userPlayerIndex ? "your" : `${players[index].display}'s`;
  }

  return (
    <div className="simpleGame" data-testid="nim-game">
      <details className="simpleGame-rules">
        <summary>How to play</summary>
        <ol className="simpleGame-rulesList">
          <li>The game starts with a pile of objects.</li>
          <li>Players take turns removing 1, 2, or 3 objects from the pile.</li>
          <li>The player who removes the last object loses!</li>
        </ol>
        <p className="simpleGame-rulesHint">
          Think strategically — force your opponent into a losing position.
        </p>
      </details>

      <div className="simpleGame-section">
        <div className="nim-pile">
          <span className="nim-pileCount">{view.remaining}</span>
          <span className="nim-pileLabel">object{view.remaining !== 1 ? "s" : ""} remaining</span>
        </div>

        {view.remaining > 0 && (
          <p className="simpleGame-status">
            <span className="simpleGame-statusLabel">Turn: </span>
            <span className="simpleGame-statusName">{playerPoss(view.nextPlayer)}</span>
          </p>
        )}

        {view.remaining === 0 && (
          <p className="simpleGame-winner">
            {playerDisplay(view.nextPlayer)} won — forced {playerDisplay(1 - view.nextPlayer)} to
            take the last object!
          </p>
        )}

        {userPlayerIndex >= 0 && (
          <div className="simpleGame-actions">
            <button
              className="secondary narrow"
              disabled={disabled || view.remaining < 1}
              onClick={() => makeMove(1)}
            >
              Take 1
            </button>
            <button
              className="secondary narrow"
              disabled={disabled || view.remaining < 2}
              onClick={() => makeMove(2)}
            >
              Take 2
            </button>
            <button
              className="secondary narrow"
              disabled={disabled || view.remaining < 3}
              onClick={() => makeMove(3)}
            >
              Take 3
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
