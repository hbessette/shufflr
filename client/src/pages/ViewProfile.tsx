import "./Profile.css";
import type { SafeUserInfo } from "@shufflr/shared";
import { useEffect, useState } from "react";
import useTimeSince from "../hooks/useTimeSince";
import { getUserById } from "../services/userService";
import Achievements from "../components/Achievements.tsx";
import StatsPanel from "../components/StatsPanel.tsx";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import { UserCircle, Trophy, BarChart2 } from "lucide-react";

type Tab = "achievements" | "stats";

interface ViewProfileProps {
  username: string;
}

export default function ViewProfile({ username }: ViewProfileProps) {
  const [state, setState] = useState<
    { type: "waiting" } | { type: "error"; msg: string } | { type: "profile"; user: SafeUserInfo }
  >({ type: "waiting" });
  const [tab, setTab] = useState<Tab>("achievements");
  const timeSince = useTimeSince();

  useEffect(() => {
    let cancel = false;
    getUserById(username)
      .then((response) => {
        if (cancel) return;
        if ("error" in response) {
          setState({ type: "error", msg: response.error });
        } else {
          setState({ type: "profile", user: response });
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
  if (state.type === "error")
    return (
      <div className="content" style={{ color: "var(--color-danger)" }}>
        {state.msg}
      </div>
    );

  const { user } = state;

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div className="profile-avatar">
          <UserCircle size={28} />
        </div>
        <div className="profile-header-info">
          <h2 className="profile-display-name">{user.display}</h2>
          <div className="profile-username">@{user.username}</div>
          <div className="profile-joined">Joined {timeSince(user.createdAt)}</div>
        </div>
      </div>

      <div className="profile-card profile-card--tabbed">
        <div className="profile-tabs">
          <button
            className={`profile-tab${tab === "achievements" ? " active" : ""}`}
            onClick={() => setTab("achievements")}
          >
            <Trophy size={14} /> Achievements
          </button>
          <button
            className={`profile-tab${tab === "stats" ? " active" : ""}`}
            onClick={() => setTab("stats")}
          >
            <BarChart2 size={14} /> Stats
          </button>
        </div>

        <div className="profile-card-body">
          {tab === "achievements" && <Achievements username={user.username} />}
          {tab === "stats" && (
            <StatsPanel username={user.username} isOwner={false} showHeading={false} />
          )}
        </div>
      </div>
    </div>
  );
}
