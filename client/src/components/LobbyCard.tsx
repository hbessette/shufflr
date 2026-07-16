import "./LobbyCard.css";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LobbyInfo } from "@shufflr/shared";
import useAuth from "../hooks/useAuth.ts";
import { joinLobby, kickPlayer, leaveLobby, startLobby } from "../services/lobbyService.ts";
import { gameNames } from "../util/consts.ts";

const LobbyStatusMap = {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  in_progress: "In Progress",
  waiting: "Waiting",
  finished: "Finished",
};
/**
 * Makes a single lobby row with game type, host, player count, status, and action buttons.
 * When the current user is the host, shows kick controls for each other player below the row.
 */
export default function LobbyCard({
  lobby,
  currentUsername,
  onRefresh,
}: {
  lobby: LobbyInfo;
  currentUsername: string;
  onRefresh: () => void;
}) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [err, setErr] = useState<string | null>(null);

  const isHost = lobby.createdBy.username === currentUsername;
  const isPlayer = lobby.players.some((p) => p.username === currentUsername);
  const isWaiting = lobby.status === "waiting";
  // all game types need at least 2 players, don't let host start with just themselves
  const canStart = lobby.players.length >= 2;
  const otherPlayers = lobby.players.filter((p) => p.username !== currentUsername);

  const handleJoin = async () => {
    const result = await joinLobby(auth, lobby.lobbyId);
    if ("error" in result) {
      setErr(result.error);
    } else {
      onRefresh();
    }
  };

  const handleLeave = async () => {
    const result = await leaveLobby(auth, lobby.lobbyId);
    if ("error" in result) {
      setErr(result.error);
    } else {
      onRefresh();
    }
  };

  const handleKick = async (username: string) => {
    const result = await kickPlayer(auth, lobby.lobbyId, username);
    if ("error" in result) {
      setErr(result.error);
    } else {
      onRefresh();
    }
  };

  const handleStart = async () => {
    const result = await startLobby(auth, lobby.lobbyId);
    if ("error" in result) {
      setErr(result.error);
    } else if (result.gameId) {
      navigate(`/game/${result.gameId}`);
    } else {
      // game id missing somehow, just refresh the list
      onRefresh();
    }
  };

  return (
    <div className="lobbyCard" role="listitem">
      <div className="lobbyCardRow">
        <div className="playerCount">
          {lobby.players.length}/{lobby.maxPlayers}
        </div>
        <div className="mid">
          <div>{gameNames[lobby.gameType]}</div>
          <div className="smallAndGray">Hosted by {lobby.createdBy.username}</div>
        </div>
        <div className="smallAndGray">{LobbyStatusMap[lobby.status]}</div>
        <div>
          {err && <span className="error-message">{err}</span>}
          {isWaiting && !isPlayer && (
            <button className="secondary narrow" onClick={handleJoin}>
              Join
            </button>
          )}
          {isWaiting && isPlayer && !isHost && (
            <button className="secondary narrow" onClick={handleLeave}>
              Leave
            </button>
          )}
          {isWaiting && isHost && canStart && (
            <button className="primary narrow" onClick={handleStart}>
              Start Game
            </button>
          )}
          {isWaiting && isHost && !canStart && (
            <span className="smallAndGray">Waiting for players</span>
          )}
        </div>
      </div>
      {/* kick row — only visible to host when there are other players */}
      {isWaiting && isHost && otherPlayers.length > 0 && (
        <div className="kickRow">
          {otherPlayers.map((p) => (
            <div key={p.username} className="kickEntry">
              <span className="smallAndGray">{p.username}</span>
              <button className="secondary narrow" onClick={() => handleKick(p.username)}>
                Kick
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
