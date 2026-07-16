import "./LeaderboardView.css";
import React, { useState } from "react";
import type {
  GameKey,
  LeaderboardEntry,
  LeaderboardPage,
  LeaderboardSnapshot,
  UserRankContext,
} from "@shufflr/shared";
import { ChevronLeft, ChevronRight, Crown } from "lucide-react";
import LoadingSpinner from "./LoadingSpinner.tsx";
import { gameNames } from "../util/consts.ts";
import UserLink from "./UserLink.tsx";

type GameFilter = "overall" | GameKey;
type MetricFilter = "wins" | "elo";

function getPage(
  snap: LeaderboardSnapshot,
  game: GameFilter,
  metric: MetricFilter,
): LeaderboardPage | undefined {
  if (game === "overall") return snap.totalWins;
  if (metric === "wins") return snap.winsByGame[game];
  return snap.eloByGame[game];
}

function getUserContext(
  snap: LeaderboardSnapshot,
  game: GameFilter,
  metric: MetricFilter,
): UserRankContext | undefined {
  if (game === "overall") return snap.userContext?.totalWins ?? undefined;
  if (metric === "wins") return snap.userContext?.winsByGame[game];
  return snap.userContext?.eloByGame[game];
}

function getValueLabel(game: GameFilter, metric: MetricFilter): string {
  if (game === "overall") return "Wins";
  return metric === "wins" ? "Wins" : "ELO";
}

function rankMedal(rank: number): React.ReactNode {
  if (rank === 1) return <Crown size={18} className="lb-crown lb-crown--1" />;
  if (rank === 2) return <Crown size={16} className="lb-crown lb-crown--2" />;
  if (rank === 3) return <Crown size={14} className="lb-crown lb-crown--3" />;
  return `#${rank}`;
}

type Props = {
  leaderboardSnapshot: LeaderboardSnapshot | null;
  currentUser: string | undefined;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
};

export default function LeaderboardView({
  leaderboardSnapshot,
  currentUser,
  page,
  setPage,
}: Props) {
  const [selectedGame, setSelectedGame] = useState<GameFilter>("overall");
  const [selectedMetric, setSelectedMetric] = useState<MetricFilter>("wins");

  const availableGames: GameFilter[] = ["overall"];
  if (leaderboardSnapshot) {
    const gameSet = new Set<GameKey>([
      ...(Object.keys(leaderboardSnapshot.winsByGame) as GameKey[]),
      ...(Object.keys(leaderboardSnapshot.eloByGame) as GameKey[]),
    ]);
    availableGames.push(...gameSet);
  }

  const hasElo =
    selectedGame !== "overall" &&
    leaderboardSnapshot !== null &&
    selectedGame in leaderboardSnapshot.eloByGame;

  const effectiveMetric: MetricFilter =
    selectedGame === "overall" || !hasElo ? "wins" : selectedMetric;

  const activePage = leaderboardSnapshot
    ? getPage(leaderboardSnapshot, selectedGame, effectiveMetric)
    : undefined;
  const userContext = leaderboardSnapshot
    ? getUserContext(leaderboardSnapshot, selectedGame, effectiveMetric)
    : undefined;
  const valueLabel = getValueLabel(selectedGame, effectiveMetric);

  const pageSize = leaderboardSnapshot?.pageSize ?? 10;
  const totalEntries = activePage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  function handleGameChange(game: GameFilter) {
    setSelectedGame(game);
    setPage(1);
  }

  function handleMetricChange(metric: MetricFilter) {
    setSelectedMetric(metric);
    setPage(1);
  }

  return (
    <div className="lb">
      <div className="lb-filters">
        <div className="lb-filter-group">
          <label className="lb-filter-label" htmlFor="lb-game-select">
            Game
          </label>
          <select
            id="lb-game-select"
            className="lb-select"
            value={selectedGame}
            onChange={(e) => handleGameChange(e.target.value as GameFilter)}
          >
            <option value="overall">Overall</option>
            {availableGames
              .filter((g) => g !== "overall")
              .map((g) => (
                <option key={g} value={g}>
                  {gameNames[g] ?? g}
                </option>
              ))}
          </select>
        </div>

        {selectedGame !== "overall" && hasElo && (
          <div className="lb-filter-group">
            <label className="lb-filter-label">Metric</label>
            <div className="lb-metric-toggle">
              <button
                className={`lb-metric-btn${effectiveMetric === "wins" ? " active" : ""}`}
                onClick={() => handleMetricChange("wins")}
              >
                Wins
              </button>
              <button
                className={`lb-metric-btn${effectiveMetric === "elo" ? " active" : ""}`}
                onClick={() => handleMetricChange("elo")}
              >
                ELO
              </button>
            </div>
          </div>
        )}
      </div>

      {!leaderboardSnapshot ? (
        <LoadingSpinner center />
      ) : !activePage || activePage.entries.length === 0 ? (
        <div className="lb-empty">No entries yet.</div>
      ) : (
        <>
          <table className="lb-table">
            <thead>
              <tr>
                <th className="lb-th lb-th--rank">Rank</th>
                <th className="lb-th lb-th--player">Player</th>
                <th className="lb-th lb-th--value">{valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {activePage.entries.map((entry: LeaderboardEntry) => (
                <tr
                  key={entry.username}
                  className={`lb-row${entry.username === currentUser ? " lb-row--me" : ""}${entry.rank <= 3 ? ` lb-row--top${entry.rank}` : ""}`}
                >
                  <td className="lb-td lb-td--rank">{rankMedal(entry.rank)}</td>
                  <td className="lb-td lb-td--player">
                    <UserLink
                      user={{
                        username: entry.username,
                        display: entry.username,
                        createdAt: new Date(),
                      }}
                    />
                  </td>
                  <td className="lb-td lb-td--value">{entry.value}</td>
                </tr>
              ))}
              {Array.from({ length: pageSize - activePage.entries.length }).map((_, i) => (
                <tr key={`empty-${i}`} className="lb-row lb-row--empty">
                  <td className="lb-td lb-td--rank" />
                  <td className="lb-td lb-td--player" />
                  <td className="lb-td lb-td--value" />
                </tr>
              ))}
            </tbody>
          </table>

          <div className="lb-context" style={{ visibility: userContext ? "visible" : "hidden" }}>
            {userContext && (
              <>
                <div className="lb-context-header">
                  Your rank: <strong>#{userContext.rank}</strong> &mdash; {valueLabel}:{" "}
                  <strong>{userContext.value}</strong>
                </div>
                {userContext.nearby.length > 0 && (
                  <div className="lb-context-nearby">
                    <span className="lb-context-nearby-label">Nearby</span>
                    {userContext.nearby.map((e) => (
                      <div
                        key={e.username}
                        className={`lb-context-row${e.username === currentUser ? " lb-context-row--me" : ""}`}
                      >
                        <span className="lb-context-rank">#{e.rank}</span>
                        <span>{e.username}</span>
                        <span className="lb-context-value">{e.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="lb-pagination">
            <button
              className="secondary narrow lb-page-btn"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <span className="lb-page-info">
              {page} / {totalPages}
            </span>
            <button
              className="secondary narrow lb-page-btn"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
