import "./CommunityList.css";
import { useNavigate } from "react-router-dom";
import CommunitySummaryView from "../components/CommunitySummaryView.tsx";
import useCommunityList from "../hooks/useCommunityList.ts";
import { Users, Plus } from "lucide-react";
import LoadingSpinner from "../components/LoadingSpinner.tsx";

export default function CommunityList() {
  const communities = useCommunityList();
  const navigate = useNavigate();

  if (!communities) return <LoadingSpinner />;
  return (
    <div className="communitylist-page">
      <div className="communitylist-toolbar">
        <h2 className="communitylist-title">Communities</h2>
        <button className="primary narrow" onClick={() => navigate("/community/new")}>
          <Plus size={15} /> New Community
        </button>
      </div>

      <div className="communitylist-card">
        <div className="communitylist-card-header">
          <Users size={15} />
          <span>All Communities</span>
          {"message" in communities ? null : (
            <span className="communitylist-count">{communities.length}</span>
          )}
        </div>
        {"message" in communities ? (
          <div className="communitylist-empty">{communities.message}</div>
        ) : (
          <div role="list">
            {communities.map((community) => (
              <CommunitySummaryView {...community} key={community.communityId} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
