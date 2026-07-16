import "./GameList.css";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import GameSummaryView from "../components/GameSummaryView.tsx";
import useInfiniteGameList from "../hooks/useInfiniteGameList.ts";
import useLoginContext from "../hooks/useLoginContext.ts";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import { Gamepad2, CheckCircle, Plus, Swords, User, Users, PenLine } from "lucide-react";
import type { GameKey } from "@shufflr/shared";
import { gameNames } from "../util/consts.ts";
import type { GameListFilters } from "../services/gameService.ts";

type StatusFilter = "waiting" | "active";
type TimeFilter = "today" | "week" | "month" | "all";

const timeLabels: Record<TimeFilter, string> = {
  today: "Today",
  week: "This Week",
  month: "This Month",
  all: "All Time",
};

const ALL_GAME_TYPES = Object.keys(gameNames) as GameKey[];
const ALL_BUCKETS = ["1", "2", "3+"] as const;
type PlayerBucket = (typeof ALL_BUCKETS)[number];

function toggle<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) {
    next.delete(value);
  } else {
    next.add(value);
  }
  return next;
}

export default function GameList() {
  const navigate = useNavigate();
  const { user } = useLoginContext();

  const [statusFilters, setStatusFilters] = useState<Set<StatusFilter>>(
    new Set(["waiting", "active"] as StatusFilter[]),
  );
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [yourGames, setYourGames] = useState(false);
  const [createdByMe, setCreatedByMe] = useState(false);
  const [gameTypeExclusions, setGameTypeExclusions] = useState<Set<GameKey>>(new Set());
  const [playerCountExclusions, setPlayerCountExclusions] = useState<Set<PlayerBucket>>(new Set());

  const includedGameTypes = ALL_GAME_TYPES.filter((t) => !gameTypeExclusions.has(t));
  const includedBuckets = ALL_BUCKETS.filter((b) => !playerCountExclusions.has(b));

  const sharedFilters: GameListFilters = {
    since: timeFilter !== "all" ? timeFilter : undefined,
    gameTypes: includedGameTypes.length < ALL_GAME_TYPES.length ? includedGameTypes : undefined,
    playerBuckets: includedBuckets.length < ALL_BUCKETS.length ? includedBuckets : undefined,
    player: yourGames ? user.username : undefined,
    createdBy: createdByMe ? user.username : undefined,
  };

  const activeStatuses = [...statusFilters];
  const ongoingHook = useInfiniteGameList({
    ...sharedFilters,
    statuses: activeStatuses.length > 0 ? activeStatuses : ["waiting", "active"],
  });
  const doneHook = useInfiniteGameList({ ...sharedFilters, statuses: ["done"] });

  return (
    <div className="gamelist-page">
      <div className="gamelist-toolbar">
        <h2 className="gamelist-title">Games</h2>
        <div className="gamelist-actions">
          <button className="primary narrow" onClick={() => navigate("/game/new")}>
            <Plus size={15} /> New Game
          </button>
          <button className="secondary narrow" onClick={() => navigate("/matchmaking")}>
            <Swords size={15} /> Find Match
          </button>
        </div>
      </div>

      <div className="gamelist-filters">
        {/* Status */}
        <div className="gamelist-filter-group">
          <span className="gamelist-filter-label">Status</span>
          {(["waiting", "active"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              className={`gamelist-filter-btn${statusFilters.has(s) ? " active" : ""} status-${s}`}
              onClick={() => setStatusFilters((p) => toggle(p, s))}
            >
              {s === "waiting" ? "Waiting" : "In Progress"}
            </button>
          ))}
        </div>

        {/* Time */}
        <div className="gamelist-filter-group">
          <span className="gamelist-filter-label">Time</span>
          {(["today", "week", "month", "all"] as TimeFilter[]).map((t) => (
            <button
              key={t}
              className={`gamelist-filter-btn${timeFilter === t ? " active" : ""}`}
              onClick={() => setTimeFilter(t)}
            >
              {timeLabels[t]}
            </button>
          ))}
        </div>

        {/* Game type */}
        <div className="gamelist-filter-group">
          <span className="gamelist-filter-label">Game</span>
          {ALL_GAME_TYPES.map((k) => (
            <button
              key={k}
              className={`gamelist-filter-btn${!gameTypeExclusions.has(k) ? " active" : ""}`}
              onClick={() => setGameTypeExclusions((p) => toggle(p, k))}
            >
              {gameNames[k]}
            </button>
          ))}
        </div>

        {/* Player count */}
        <div className="gamelist-filter-group">
          <span className="gamelist-filter-label">Players</span>
          {ALL_BUCKETS.map((p) => (
            <button
              key={p}
              className={`gamelist-filter-btn${!playerCountExclusions.has(p) ? " active" : ""}`}
              onClick={() => setPlayerCountExclusions((prev) => toggle(prev, p))}
            >
              <Users size={13} /> {p}
            </button>
          ))}
        </div>

        {/* User toggles */}
        <div className="gamelist-filter-group gamelist-filter-group--no-border">
          <button
            className={`gamelist-filter-btn${yourGames ? " active" : ""}`}
            onClick={() => setYourGames((v) => !v)}
          >
            <User size={13} /> Your Games
          </button>
          <button
            className={`gamelist-filter-btn${createdByMe ? " active" : ""}`}
            onClick={() => setCreatedByMe((v) => !v)}
          >
            <PenLine size={13} /> Created by Me
          </button>
        </div>
      </div>

      {ongoingHook.error && doneHook.error ? (
        <div className="gamelist-empty">{ongoingHook.error}</div>
      ) : (
        <div className="gamelist-sections">
          <div className="gamelist-section" onScroll={ongoingHook.onListScroll}>
            <div className="gamelist-section-header">
              <Gamepad2 size={16} />
              <span>Ongoing</span>
              <span className="gamelist-count">{ongoingHook.games.length}</span>
            </div>
            {ongoingHook.games.length === 0 && ongoingHook.isLoading ? (
              <div className="gamelist-section-loading gamelist-section-loading--fill">
                <LoadingSpinner center />
              </div>
            ) : ongoingHook.games.length === 0 ? (
              <div className="gamelist-empty-section">No ongoing games.</div>
            ) : (
              <>
                {ongoingHook.games.map((game) => (
                  <GameSummaryView {...game} key={game.gameId} />
                ))}
                {ongoingHook.isLoading && (
                  <div className="gamelist-section-loading">
                    <LoadingSpinner center />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="gamelist-section" onScroll={doneHook.onListScroll}>
            <div className="gamelist-section-header">
              <CheckCircle size={16} />
              <span>Finished</span>
              <span className="gamelist-count">{doneHook.games.length}</span>
            </div>
            {doneHook.games.length === 0 && doneHook.isLoading ? (
              <div className="gamelist-section-loading gamelist-section-loading--fill">
                <LoadingSpinner center />
              </div>
            ) : doneHook.games.length === 0 ? (
              <div className="gamelist-empty-section">No finished games.</div>
            ) : (
              <>
                {doneHook.games.map((game) => (
                  <GameSummaryView {...game} key={game.gameId} />
                ))}
                {doneHook.isLoading && (
                  <div className="gamelist-section-loading">
                    <LoadingSpinner center />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
