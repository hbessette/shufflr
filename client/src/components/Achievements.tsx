import "./Achievements.css";
import type { AchievementEntry } from "@shufflr/shared";
import { useEffect, useState } from "react";
import { getAchievements } from "../services/statsService.ts";
import LoadingSpinner from "./LoadingSpinner.tsx";

interface AchievementsProps {
  username: string;
}

export default function Achievements({ username }: AchievementsProps) {
  const [state, setState] = useState<
    | { type: "waiting" }
    | { type: "error"; msg: string }
    | { type: "loaded"; achievements: AchievementEntry[] }
  >({ type: "waiting" });

  useEffect(() => {
    let cancel = false;
    getAchievements(username)
      .then((data) => {
        if (cancel) return;
        if ("error" in data) {
          setState({ type: "error", msg: data.error });
        } else {
          setState({ type: "loaded", achievements: data });
        }
      })
      .catch((err) => {
        if (cancel) return;
        setState({ type: "error", msg: `${err}` });
      });
    return () => {
      cancel = true;
    };
  }, [username]);

  if (state.type === "waiting") return <LoadingSpinner center />;
  if (state.type === "error") return null;

  const { achievements } = state;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div>
      <div className="achievements-heading">
        <span>
          {unlockedCount} / {achievements.length} unlocked
        </span>
        <span className="achievements-count">{achievements.length}</span>
      </div>
      <div className="achievements-list">
        {achievements.map((a) => (
          <div key={a.id} className={`achievement${a.unlocked ? " achievement--unlocked" : ""}`}>
            <div className="achievement-title">
              {a.name}
              {a.unlocked && (
                <span className="achievement-check" aria-hidden>
                  ✓
                </span>
              )}
            </div>
            <div className="achievement-desc">{a.description}</div>
            {a.target !== undefined && a.progress !== undefined && !a.unlocked && (
              <div className="achievement-progress">
                <div className="achievement-progress-bar-track">
                  <div
                    className="achievement-progress-bar-fill"
                    style={{ width: `${Math.min(100, (a.progress / a.target) * 100)}%` }}
                  />
                </div>
                <span className="achievement-progress-label">
                  {a.progress} / {a.target}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
