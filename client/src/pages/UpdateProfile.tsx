import "./Profile.css";
import { useState } from "react";
import useLoginContext from "../hooks/useLoginContext";
import useTimeSince from "../hooks/useTimeSince";
import useEditProfileForm from "../hooks/useEditProfileForm";
import Achievements from "../components/Achievements.tsx";
import StatsPanel from "../components/StatsPanel.tsx";
import { UserCircle, Trophy, BarChart2, Settings, Eye, EyeOff } from "lucide-react";

type Tab = "achievements" | "stats" | "edit";

export default function UpdateProfile() {
  const { user, pass } = useLoginContext();
  const timeSince = useTimeSince();
  const [tab, setTab] = useState<Tab>("achievements");
  const [showPass, setShowPass] = useState(false);
  const { display, setDisplay, password, setPassword, confirm, setConfirm, err, handleSubmit } =
    useEditProfileForm();

  const auth = { username: user.username, password: pass };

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
          <button
            className={`profile-tab${tab === "edit" ? " active" : ""}`}
            onClick={() => setTab("edit")}
          >
            <Settings size={14} /> Edit Profile
          </button>
        </div>

        <div className="profile-card-body">
          {tab === "achievements" && <Achievements username={user.username} />}

          {tab === "stats" && (
            <StatsPanel username={user.username} isOwner auth={auth} showHeading={false} />
          )}

          {tab === "edit" && (
            <form className="profile-edit-form" onSubmit={handleSubmit}>
              <div className="profile-field">
                <label className="profile-field-label" htmlFor="profile-display">
                  Display Name
                </label>
                <div className="profile-field-row">
                  <input
                    id="profile-display"
                    value={display}
                    onChange={(e) => setDisplay(e.target.value)}
                    placeholder="Display name"
                  />
                  <button
                    type="button"
                    className="secondary narrow"
                    onClick={() => setDisplay(user.display)}
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="profile-field">
                <label className="profile-field-label" htmlFor="profile-password">
                  New Password
                </label>
                <div className="profile-field-row">
                  <input
                    id="profile-password"
                    type={showPass ? "text" : "password"}
                    placeholder="New password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="secondary narrow"
                    aria-label={showPass ? "Hide password" : "Show password"}
                    onClick={() => setShowPass((v) => !v)}
                  >
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <button
                    type="button"
                    className="secondary narrow"
                    onClick={() => {
                      setPassword("");
                      setConfirm("");
                    }}
                  >
                    Clear
                  </button>
                </div>
                <div className="profile-field-row">
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="Confirm new password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    aria-label="Confirm new password"
                  />
                </div>
              </div>

              {err && <p className="error-message">{err}</p>}

              <div className="profile-form-footer">
                <button type="submit" className="primary narrow">
                  Save Changes
                </button>
                <span className="profile-form-note">You will be logged out after saving.</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
