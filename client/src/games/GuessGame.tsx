import "./SimpleGame.css";
import type { GuessMove, GuessView } from "@shufflr/shared";
import type { GameProps } from "../util/types.ts";
import { useState } from "react";

export default function GuessGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<GuessView, GuessMove>) {
  const [guess, setGuess] = useState(16);
  const playerHasGuessed = view.finished || view.guesses[userPlayerIndex] !== false;

  function isBestGuess(index: number) {
    if (!view.finished) return false;
    const g = view.guesses[index];
    for (const otherGuess of view.guesses) {
      if (Math.abs(otherGuess - view.secret) < Math.abs(g - view.secret)) {
        return false;
      }
    }
    return true;
  }

  function getGuessText(g: boolean | number, index: number) {
    if (index === userPlayerIndex) {
      if (view.finished) return `Guessed ${g}`;
      return view.myGuess ? `Guessed ${view.myGuess}` : "Hasn't guessed yet";
    }
    if (g === false) return "Hasn't guessed yet";
    if (g === true) return "Has guessed";
    return `Guessed ${g}`;
  }

  return (
    <div className="simpleGame" data-testid="guess-game">
      <div className="simpleGame-section">
        <p className="simpleGame-status">
          Players guess a number between <span className="simpleGame-statusName">1</span> and{" "}
          <span className="simpleGame-statusName">100</span>. The closest wins!
        </p>

        <div className="simpleGame-playerList">
          {view.guesses.map((g, index) => (
            <div key={index} className="simpleGame-playerRow">
              <span
                className={`simpleGame-playerName${isBestGuess(index) ? " simpleGame-playerWinner" : ""}`}
              >
                {players[index].display}
                {isBestGuess(index) && " 👑"}
              </span>
              <span className="simpleGame-playerStatus">{getGuessText(g, index)}</span>
            </div>
          ))}
        </div>

        {view.finished && (
          <p className="simpleGame-winner">Game over! The secret number was {view.secret}.</p>
        )}

        {!view.finished &&
          userPlayerIndex >= 0 &&
          (playerHasGuessed ? (
            <p className="simpleGame-waiting">Waiting for other players…</p>
          ) : (
            <form
              className="simpleGame-guessForm"
              onSubmit={(e) => {
                e.preventDefault();
                makeMove(guess);
              }}
            >
              <div className="simpleGame-sliderWrap">
                <span className="simpleGame-sliderValue">{guess}</span>
                <input
                  type="range"
                  className="simpleGame-slider"
                  value={guess}
                  min={1}
                  max={100}
                  step={1}
                  onChange={(e) => setGuess(parseInt(e.target.value))}
                />
                <div className="simpleGame-sliderRange">
                  <span>1</span>
                  <span>100</span>
                </div>
              </div>
              <button className="primary narrow">Submit Guess</button>
            </form>
          ))}
      </div>
    </div>
  );
}
