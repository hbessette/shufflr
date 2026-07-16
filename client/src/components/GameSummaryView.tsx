import "./GameSummaryView.css";
import type { GameInfo } from "@shufflr/shared";
import { NavLink } from "react-router-dom";
import { gameNames } from "../util/consts.ts";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "./UserLink.tsx";

const statusLabel: Record<string, string> = {
  waiting: "Waiting",
  active: "In Progress",
  done: "Finished",
};

export default function GameSummaryView({
  gameId,
  status,
  type,
  players,
  createdAt,
  createdBy,
}: GameInfo) {
  const timeSince = useTimeSince();
  const numPlayers = players.length;

  return (
    <NavLink to={`/game/${gameId}`} className="gameSummary" role="listitem">
      {statusLabel[status] && (
        <span className={`gameStatus gameStatus--${status}`}>{statusLabel[status]}</span>
      )}
      <span className="gameSummary-name">
        {gameNames[type]}
        <span className="gameSummary-players">
          {" "}
          · {numPlayers} player{numPlayers === 1 ? "" : "s"}
        </span>
      </span>
      <span className="gameSummary-meta">
        <UserLink user={createdBy} capitalize /> · {timeSince(createdAt)}
      </span>
    </NavLink>
  );
}
