import "./GamePanel.css";
import { type GameInfo, gamePlayerLimits } from "@shufflr/shared";
import { gameNames } from "../util/consts.ts";
import { useEffect } from "react";
import useLoginContext from "../hooks/useLoginContext.ts";
import useAuth from "../hooks/useAuth.ts";
import GameDispatch from "../games/GameDispatch.tsx";
import useSocketsForGame from "../hooks/useSocketsForGame.ts";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "./UserLink.tsx";
import { rematchGame } from "../services/gameService.ts";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Clock,
  Play,
  LogIn,
  Bot,
  Plus,
  Minus,
  ArrowUp,
  ArrowDown,
  RotateCcw,
} from "lucide-react";

function isBot(username: string): boolean {
  return username.startsWith("Bot ");
}

/**
 * A game panel allows viewing the status and players of a live game
 */
export default function GamePanel({
  gameId,
  type,
  players: initialPlayers,
  createdAt,
  createdBy,
  status,
  minPlayers,
}: GameInfo) {
  const { user } = useLoginContext();
  const auth = useAuth();
  const navigate = useNavigate();
  const timeSince = useTimeSince();

  const {
    view,
    players,
    userPlayerIndex,
    isDone,
    rematchGameId,
    hasWatched,
    joinGame,
    startGame,
    addBots,
    removeBots,
    swapSeats,
  } = useSocketsForGame(gameId, initialPlayers, status === "done");

  useEffect(() => {
    if (rematchGameId) navigate(`/game/${rematchGameId}`);
  }, [rematchGameId, navigate]);

  if (!hasWatched) return <div />;

  const isCreator = user.username === createdBy.username;
  const canReorderSeats = isCreator && !view;

  async function handleRematch() {
    await rematchGame(auth, gameId);
  }

  const canJoin = userPlayerIndex < 0 && !view;
  const canStart = userPlayerIndex >= 0 && !view && players.length >= minPlayers;
  const waiting = userPlayerIndex >= 0 && !view && players.length < minPlayers;
  const needed = minPlayers - players.length;

  const botCount = players.filter((p) => isBot(p.username)).length;
  const maxPlayers = gamePlayerLimits[type].max;
  const canAddBot =
    !view && userPlayerIndex >= 0 && (maxPlayers === null || players.length < maxPlayers);
  const canRemoveBot = !view && userPlayerIndex >= 0 && botCount > 0;

  return (
    <div className="gamePanel">
      <div className="gameRoster">
        <div className="gameRoster-header">
          <div className="gameRoster-info">
            <h2 className="gameRoster-title">{gameNames[type]}</h2>
            <div className="gameRoster-meta">
              <Clock size={12} />
              <span>Created {timeSince(createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="gameRoster-players">
          <div className="gameRoster-players-label">
            <Users size={13} />
            <span>Players · {players.length}</span>
          </div>
          <div className="gameRoster-list" role="list">
            {players.map((player, index) => (
              <div className="gameRoster-player" role="listitem" key={player.username}>
                <span className="gameRoster-player-num">#{index + 1}</span>
                {player.username === user.username ? (
                  <span className="gameRoster-player-you">You</span>
                ) : isBot(player.username) ? (
                  <span className="gameRoster-player-bot">
                    <Bot size={12} /> {player.username}
                  </span>
                ) : (
                  <UserLink user={player} />
                )}
                {canReorderSeats && (
                  <span className="gameRoster-seat-btns">
                    <button
                      className="gameRoster-seat-btn"
                      onClick={() => swapSeats(index, index - 1)}
                      disabled={index === 0}
                      aria-label="Move up"
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      className="gameRoster-seat-btn"
                      onClick={() => swapSeats(index, index + 1)}
                      disabled={index === players.length - 1}
                      aria-label="Move down"
                    >
                      <ArrowDown size={11} />
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
          {waiting && (
            <div className="gameRoster-waiting">
              Waiting for {needed} more player{needed === 1 ? "" : "s"} to start
            </div>
          )}
        </div>

        <div className="gameRoster-action">
          {canJoin && (
            <button className="primary narrow gameRoster-btn" onClick={joinGame}>
              <LogIn size={14} /> Join
            </button>
          )}
          {!view && userPlayerIndex >= 0 && (
            <div className="gameRoster-bots">
              <button
                className="gameRoster-bot-btn"
                onClick={() => removeBots(1)}
                disabled={!canRemoveBot}
                aria-label="Remove bot"
              >
                <Minus size={12} />
              </button>
              <span className="gameRoster-bot-label">
                <Bot size={13} /> {botCount}
              </span>
              <button
                className="gameRoster-bot-btn"
                onClick={() => addBots(1)}
                disabled={!canAddBot}
                aria-label="Add bot"
              >
                <Plus size={12} />
              </button>
            </div>
          )}
          {canStart && (
            <button className="primary narrow gameRoster-btn" onClick={startGame}>
              <Play size={14} /> Start Game
            </button>
          )}
          {isDone && userPlayerIndex >= 0 && (
            <button className="secondary narrow gameRoster-btn" onClick={handleRematch}>
              <RotateCcw size={14} /> Play Again
            </button>
          )}
        </div>
      </div>

      <div className={`gameFrame${view ? "" : " gameFrame--waiting"}`}>
        {view ? (
          <GameDispatch
            gameId={gameId}
            userPlayerIndex={userPlayerIndex}
            players={players}
            view={view}
          />
        ) : (
          <div className="gameFrame-waiting-msg">Waiting for the game to begin…</div>
        )}
      </div>
    </div>
  );
}
