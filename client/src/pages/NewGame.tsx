import "./NewGame.css";
import useNewGameForm from "../hooks/useNewGameForm.ts";
import GamePicker from "../components/GamePicker.tsx";
import type { GameKey } from "@shufflr/shared";

/** Seat labels for a given player count */
const seatLabels: Record<number, string[]> = {
  2: ["Seat 1 (first to join)", "Seat 2"],
  4: ["Seat 1 (first to join)", "Seat 2", "Seat 3", "Seat 4"],
};

function DealerSelector({
  label,
  seatCount,
  value,
  onChange,
}: {
  label: string;
  seatCount: number;
  value: number | "random" | undefined;
  onChange: (v: number | "random") => void;
}) {
  const seats =
    seatLabels[seatCount] ?? Array.from({ length: seatCount }, (_, i) => `Seat ${i + 1}`);
  const current = value ?? 0;
  return (
    <label className="newgame-option-select">
      {label}
      <select
        value={current === "random" ? "random" : String(current)}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === "random" ? "random" : parseInt(v));
        }}
      >
        <option value="random">Random</option>
        {seats.map((name, i) => (
          <option key={i} value={String(i)}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function NewGame() {
  const {
    gameKey,
    selectGame,
    presidentOptions,
    setPresidentOptions,
    euchreOptions,
    setEuchreOptions,
    ginRummyOptions,
    setGinRummyOptions,
    crazyEightsOptions,
    setCrazyEightsOptions,
    err,
    handleSubmit,
  } = useNewGameForm();
  const onSelect = selectGame as (key: GameKey) => void;

  return (
    <div className="newgame-page">
      <div className="newgame-header">
        <h2 className="newgame-title">Create New Game</h2>
        <p className="newgame-subtitle">Pick a game to start a new session</p>
      </div>

      <form onSubmit={handleSubmit}>
        <GamePicker selected={gameKey} onSelect={onSelect} />

        {gameKey === "president" && (
          <fieldset className="newgame-options">
            <legend>Rule Options</legend>
            <label className="newgame-option-checkbox">
              <input
                type="checkbox"
                checked={presidentOptions.twoAsLastCardIsToilet}
                onChange={(e) =>
                  setPresidentOptions((o) => ({ ...o, twoAsLastCardIsToilet: e.target.checked }))
                }
              />
              Playing a 2 as your last card makes you Toilet
            </label>
            <label className="newgame-option-checkbox">
              <input
                type="checkbox"
                checked={presidentOptions.doubleTrade}
                onChange={(e) =>
                  setPresidentOptions((o) => ({ ...o, doubleTrade: e.target.checked }))
                }
              />
              President &amp; Toilet get 2 trades instead of 1
            </label>
          </fieldset>
        )}

        {gameKey === "euchre" && (
          <fieldset className="newgame-options">
            <legend>Rule Options</legend>
            <label className="newgame-option-checkbox">
              <input
                type="checkbox"
                checked={euchreOptions.noStickTheDealer}
                onChange={(e) =>
                  setEuchreOptions((o) => ({ ...o, noStickTheDealer: e.target.checked }))
                }
              />
              Re-deal if everyone passes in round 2 (no stick the dealer)
            </label>
            <DealerSelector
              label="Starting dealer"
              seatCount={4}
              value={euchreOptions.initialDealer}
              onChange={(v) => setEuchreOptions((o) => ({ ...o, initialDealer: v }))}
            />
          </fieldset>
        )}

        {gameKey === "ginRummy" && (
          <fieldset className="newgame-options">
            <legend>Rule Options</legend>
            <DealerSelector
              label="Starting dealer"
              seatCount={2}
              value={ginRummyOptions.initialDealer}
              onChange={(v) => setGinRummyOptions((o) => ({ ...o, initialDealer: v }))}
            />
          </fieldset>
        )}

        {gameKey === "crazyEights" && (
          <fieldset className="newgame-options">
            <legend>Rule Options</legend>
            <label className="newgame-option-select">
              Number of decks
              <select
                value={crazyEightsOptions.deckCount}
                onChange={(e) =>
                  setCrazyEightsOptions((o) => ({ ...o, deckCount: Number(e.target.value) }))
                }
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
          </fieldset>
        )}

        {err && <p className="error-message newgame-err">{err}</p>}

        <div className="newgame-actions">
          <button className="primary narrow" disabled={!gameKey}>
            Create Game
          </button>
        </div>
      </form>
    </div>
  );
}
