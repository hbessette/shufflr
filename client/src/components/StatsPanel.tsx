import "./StatsPanel.css";
import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { EloHistoryEntry, GameKey, PlayerGameEntry, UserAuth } from "@shufflr/shared";
import { getEloHistory, getGameList, toggleStatsPrivacy } from "../services/statsService.ts";
import { gameNames } from "../util/consts.ts";
import { Lock, Unlock } from "lucide-react";
import LoadingSpinner from "./LoadingSpinner.tsx";

// seconds -> "1h 23m" etc
function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

interface StatsPanelProps {
  username: string;
  /** true when the logged-in user is viewing their own profile */
  isOwner: boolean;
  /** owner credentials — needed to view private stats and toggle privacy */
  auth?: UserAuth;
  /** whether to show the make private/public toggle (default true) */
  showPrivacyToggle?: boolean;
  /** whether to show the "Stats" heading (default true) */
  showHeading?: boolean;
}

/**
 * Shows a player's stats: ELO dashboard, per-game W/L breakdown, and ELO-over-time graphs.
 * Profile owner gets a privacy toggle.
 */
export default function StatsPanel({
  username,
  isOwner,
  auth,
  showPrivacyToggle = true,
  showHeading = true,
}: StatsPanelProps) {
  const [games, setGames] = useState<PlayerGameEntry[] | null>(null);
  const [eloHistories, setEloHistories] = useState<Partial<Record<GameKey, EloHistoryEntry[]>>>({});
  const [statsPrivate, setStatsPrivate] = useState<boolean | null>(null);
  const [toggleErr, setToggleErr] = useState<string | null>(null);
  const [selectedGame, setSelectedGame] = useState<GameKey | null>(null);

  useEffect(() => {
    let cancel = false;

    const fetchData = (withAuth: UserAuth | undefined) =>
      getGameList(username, withAuth).then((data) => {
        if (cancel) return;
        if ("error" in data) {
          setGames([]);
          if (data.error === "These stats are private") setStatsPrivate(true);
          return;
        }
        setStatsPrivate(false);
        setGames(data);
        setSelectedGame((cur) => cur ?? data[0]?.gameKey ?? null);
        data.forEach((entry) => {
          getEloHistory(username, entry.gameKey, withAuth)
            .then((histData) => {
              if (cancel || "error" in histData) return;
              setEloHistories((prev) => ({ ...prev, [entry.gameKey]: histData }));
            })
            .catch(() => {});
        });
      });

    if (isOwner && auth) {
      fetchData(auth).catch(() => {
        if (!cancel) setGames([]);
      });
      getGameList(username)
        .then((probe) => {
          if (cancel) return;
          if ("error" in probe && probe.error === "These stats are private") setStatsPrivate(true);
          else setStatsPrivate(false);
        })
        .catch(() => {});
    } else {
      fetchData(undefined).catch(() => {
        if (!cancel) setGames([]);
      });
    }

    return () => {
      cancel = true;
    };
  }, [username, isOwner, auth]);

  function handleToggle() {
    if (!auth) return;
    toggleStatsPrivacy(username, auth)
      .then((res) => {
        if ("error" in res) {
          setToggleErr(res.error);
        } else {
          setStatsPrivate(res.statsPrivate);
          setToggleErr(null);
        }
      })
      .catch(() => {
        setToggleErr("could not save privacy setting");
      });
  }

  const selectedEntry = games?.find((g) => g.gameKey === selectedGame) ?? null;
  const selectedHistory = selectedGame ? (eloHistories[selectedGame] ?? null) : null;

  if (!isOwner && statsPrivate === true) {
    return (
      <div className="stats-panel">
        <h3 className="stats-heading">Stats</h3>
        <p className="smallAndGray">This player&apos;s stats are private</p>
      </div>
    );
  }

  return (
    <div className="stats-panel">
      {(showHeading || (isOwner && showPrivacyToggle && statsPrivate !== null)) && (
        <div className="stats-heading-row">
          {showHeading && <h3 className="stats-heading">Stats</h3>}
          {isOwner && showPrivacyToggle && statsPrivate !== null && (
            <button
              type="button"
              className="secondary narrow stats-privacy-btn"
              onClick={handleToggle}
            >
              {statsPrivate ? (
                <>
                  <Unlock size={13} /> Make Public
                </>
              ) : (
                <>
                  <Lock size={13} /> Make Private
                </>
              )}
            </button>
          )}
        </div>
      )}
      {toggleErr && <p className="error-message">{toggleErr}</p>}

      {games === null && <LoadingSpinner center />}
      {games !== null && games.length === 0 && <p className="smallAndGray">No games played yet.</p>}

      {games !== null && games.length > 0 && (
        <>
          {/* ELO table */}
          <div className="stats-section">
            <h4 className="stats-subheading">ELO Ratings</h4>
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Game</th>
                  <th>ELO</th>
                  <th>Win Streak</th>
                </tr>
              </thead>
              <tbody>
                {games.map(({ gameKey, stats }) => (
                  <tr key={gameKey}>
                    <td>{gameNames[gameKey]}</td>
                    <td className="stats-elo">{stats.elo}</td>
                    <td>{stats.winStreak}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Game breakdown + ELO history with shared selector */}
          {selectedEntry && (
            <div className="stats-section">
              <div className="stats-chart-header">
                <h4 className="stats-subheading">Game Breakdown</h4>
                <select
                  className="stats-chart-select"
                  value={selectedGame ?? ""}
                  onChange={(e) => setSelectedGame(e.target.value as GameKey)}
                >
                  {games.map(({ gameKey }) => (
                    <option key={gameKey} value={gameKey}>
                      {gameNames[gameKey]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="stats-breakdown-top">
                <div className="stats-wld">
                  <span className="stats-win">{selectedEntry.stats.wins}W</span>
                  <span className="stats-loss">{selectedEntry.stats.losses}L</span>
                  {selectedEntry.stats.draws > 0 && (
                    <span className="stats-draw">{selectedEntry.stats.draws}D</span>
                  )}
                </div>
                {selectedEntry.stats.timePlayed !== undefined && (
                  <span className="stats-time">
                    {formatTime(selectedEntry.stats.timePlayed)} played
                  </span>
                )}
              </div>
              {(selectedHistory?.length ?? 0) >= 2 && (
                <div className="stats-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={selectedHistory ?? undefined}>
                      <XAxis dataKey="date" hide />
                      <YAxis
                        domain={["auto", "auto"]}
                        width={36}
                        tick={{ fill: "var(--color-subtle)", fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(v) => [String(v), "ELO"]}
                        contentStyle={{
                          background: "var(--color-surface-raised)",
                          border: "1px solid var(--color-border)",
                          borderRadius: "0.25rem",
                          color: "var(--color-text)",
                          fontSize: "0.8rem",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="elo"
                        dot={false}
                        stroke="var(--color-primary)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
