import "./Communities.css";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import CommunitySummaryView from "../components/CommunitySummaryView.tsx";
import MyCommunityView from "../components/MyCommunityView.tsx";
import useCommunityList from "../hooks/useCommunityList.ts";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import useAuth from "../hooks/useAuth.ts";
import CommunityGuide from "../components/CommunityGuide.tsx";
import { Users, BookMarked, Plus, Clock } from "lucide-react";

type Tab = "browse" | "mine" | "pending";

export default function Communities() {
  const communities = useCommunityList();
  const { username } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("browse");

  const all = Array.isArray(communities) ? communities : [];

  const mine = all.filter(
    (c) => c.owner.username === username || c.members.some((m) => m.username === username),
  );
  const pending = all.filter((c) => c.pending.some((m) => m.username === username));
  const browse = all.filter(
    (c) =>
      c.owner.username !== username &&
      !c.members.some((m) => m.username === username) &&
      !c.pending.some((m) => m.username === username),
  );

  return (
    <div className="communities-page">
      <div className="communities-toolbar">
        <h2 className="communities-title">Communities</h2>
        <button className="primary narrow" onClick={() => navigate("/community/new")}>
          <Plus size={15} /> New Community
        </button>
      </div>

      <CommunityGuide />

      <div className="communities-card">
        <div className="communities-tabs">
          <button
            className={`communities-tab${tab === "browse" ? " active" : ""}`}
            onClick={() => setTab("browse")}
          >
            <Users size={14} /> Browse
            {Array.isArray(communities) && (
              <span className="communities-tab-count">{browse.length}</span>
            )}
          </button>
          <button
            className={`communities-tab${tab === "mine" ? " active" : ""}`}
            onClick={() => setTab("mine")}
          >
            <BookMarked size={14} /> Joined
            <span className="communities-tab-count">{mine.length}</span>
          </button>
          <button
            className={`communities-tab${tab === "pending" ? " active" : ""}`}
            onClick={() => setTab("pending")}
          >
            <Clock size={14} /> Pending
            {pending.length > 0 && (
              <span className="communities-tab-count communities-tab-count--pending">
                {pending.length}
              </span>
            )}
          </button>
        </div>

        {communities === null ? (
          <LoadingSpinner center />
        ) : !Array.isArray(communities) ? (
          <div className="communities-empty">{communities.message}</div>
        ) : (
          <>
            {tab === "browse" &&
              (browse.length === 0 ? (
                <div className="communities-empty">No other communities to browse.</div>
              ) : (
                <div role="list">
                  {browse.map((c) => (
                    <CommunitySummaryView {...c} key={c.communityId} />
                  ))}
                </div>
              ))}

            {tab === "mine" &&
              (mine.length === 0 ? (
                <div className="communities-empty">
                  You haven&apos;t joined any communities yet.{" "}
                  <button className="communities-link-btn" onClick={() => setTab("browse")}>
                    Browse communities
                  </button>{" "}
                  to get started.
                </div>
              ) : (
                <div role="list">
                  {mine.map((c) => (
                    <MyCommunityView {...c} key={c.communityId} />
                  ))}
                </div>
              ))}

            {tab === "pending" &&
              (pending.length === 0 ? (
                <div className="communities-empty">No pending join requests.</div>
              ) : (
                <div role="list">
                  {pending.map((c) => (
                    <CommunitySummaryView {...c} key={c.communityId} />
                  ))}
                </div>
              ))}
          </>
        )}
      </div>
    </div>
  );
}
