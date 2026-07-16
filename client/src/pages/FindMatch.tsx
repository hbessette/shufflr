import "./FindMatch.css";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type GameKey, gamePlayerLimits } from "@shufflr/shared";
import useMatchmaking from "../hooks/useMatchmaking.ts";
import GamePicker from "../components/GamePicker.tsx";
import { Swords, Loader, CheckCircle, X } from "lucide-react";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function FindMatch() {
  const navigate = useNavigate();
  const [gameKey, setGameKey] = useState<GameKey | null>(null);
  const { state, gameId, elapsedSeconds, joinQueue, leaveQueue, setPlayerCount, playerCount } =
    useMatchmaking();
  const limits = gameKey ? gamePlayerLimits[gameKey] : null;
  const minPlayers = limits?.min ?? 2;
  const maxPlayers = limits?.max ?? 10;

  useEffect(() => {
    setPlayerCount(minPlayers);
  }, [gameKey, minPlayers, setPlayerCount]);

  useEffect(() => {
    if (state !== "matched" || !gameId) return;
    const timeout = setTimeout(() => navigate(`/game/${gameId}`), 1500);
    return () => clearTimeout(timeout);
  }, [state, gameId, navigate]);

  const isIdle = state === "idle";

  return (
    <div className="findmatch-page">
      <div className="findmatch-header">
        <h2 className="findmatch-title">Find Match</h2>
        <p className="findmatch-subtitle">Select a game and join the ranked matchmaking queue</p>
      </div>

      <GamePicker selected={gameKey} onSelect={setGameKey} disabled={!isIdle} />

      {gameKey && isIdle && maxPlayers > minPlayers && (
        <div className="findmatch-players">
          <span className="findmatch-players-label">Players</span>
          <div className="findmatch-players-btns">
            {Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => minPlayers + i).map(
              (n) => (
                <button
                  key={n}
                  type="button"
                  className={`findmatch-player-btn${playerCount === n ? " active" : ""}`}
                  onClick={() => setPlayerCount(n)}
                >
                  {n < maxPlayers ? `${n}+` : n}
                </button>
              ),
            )}
          </div>
        </div>
      )}

      <div className="findmatch-footer">
        {isIdle && (
          <button
            className="primary narrow findmatch-btn"
            disabled={!gameKey}
            onClick={() => gameKey && joinQueue(gameKey)}
          >
            <Swords size={15} /> Find Match
          </button>
        )}

        {state === "searching" && (
          <div className="findmatch-status findmatch-status--searching">
            <div className="findmatch-status-row">
              <Loader size={16} className="findmatch-spin" />
              <span>Searching for a match…</span>
              <span className="findmatch-timer">{formatTime(elapsedSeconds)}</span>
            </div>
            <button className="findmatch-cancel" onClick={leaveQueue}>
              <X size={14} /> Cancel
            </button>
          </div>
        )}

        {state === "matched" && (
          <div className="findmatch-status findmatch-status--matched">
            <CheckCircle size={18} />
            <span>Match found! Joining game…</span>
          </div>
        )}
      </div>
    </div>
  );
}
