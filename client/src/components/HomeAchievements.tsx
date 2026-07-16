import "./HomeAchievements.css";
import { useEffect, useState } from "react";
import type { AchievementEntry } from "@shufflr/shared";
import { getAchievements } from "../services/statsService.ts";
import LoadingSpinner from "./LoadingSpinner.tsx";
import { Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface HomeAchievementsProps {
  username: string;
}

export default function HomeAchievements({ username }: HomeAchievementsProps) {
  const navigate = useNavigate();
  const [state, setState] = useState<
    { type: "waiting" } | { type: "error" } | { type: "loaded"; achievements: AchievementEntry[] }
  >({ type: "waiting" });

  useEffect(() => {
    let cancel = false;
    getAchievements(username)
      .then((data) => {
        if (cancel) return;
        if ("error" in data) {
          setState({ type: "error" });
        } else {
          setState({ type: "loaded", achievements: data });
        }
      })
      .catch(() => {
        if (!cancel) setState({ type: "error" });
      });
    return () => {
      cancel = true;
    };
  }, [username]);

  if (state.type === "waiting") return <LoadingSpinner center />;
  if (state.type === "error") return null;

  const { achievements } = state;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const closest = achievements
    .filter((a) => !a.unlocked && a.progress !== undefined && a.target !== undefined)
    .sort((a, b) => b.progress! / b.target! - a.progress! / a.target!)
    .slice(0, 3);

  return (
    <div className="home-section">
      <div className="home-section-header">
        <Trophy size={20} />
        <h2>Achievements</h2>
        <span className="achievement-count">
          {unlockedCount}/{achievements.length}
        </span>
      </div>
      <div className="achievement-list">
        {closest.length === 0 ? (
          <div className="home-empty">No achievements in progress.</div>
        ) : (
          closest.map((a) => {
            const pct = Math.round((a.progress! / a.target!) * 100);
            return (
              <div key={a.id} className="achievement-item">
                <div className="achievement-name">{a.name}</div>
                <div className="achievement-desc">{a.description}</div>
                <div className="achievement-progress-row">
                  <div className="achievement-bar">
                    <div className="achievement-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="achievement-fraction">
                    {a.progress}/{a.target}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="home-actions">
        <button className="secondary narrow" onClick={() => navigate(`/profile/${username}`)}>
          View All
        </button>
      </div>
    </div>
  );
}
