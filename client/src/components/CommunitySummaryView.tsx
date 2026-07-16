import "./CommunitySummaryView.css";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { CommunityInfo } from "@shufflr/shared";
import useAuth from "../hooks/useAuth.ts";
import { joinCommunity } from "../services/communityService.ts";
import { Users } from "lucide-react";

/**
 * Renders a single community as part of a browse list, including a join button
 * if the current user isn't already a member or the owner
 */
export default function CommunitySummaryView({
  communityId,
  name,
  description,
  owner,
  members,
  pending,
}: CommunityInfo) {
  const auth = useAuth();
  const { username } = auth;

  const isOwner = owner.username === username;
  const isMember = members.some((m) => m.username === username);
  const isPending = pending.some((m) => m.username === username);

  const [requested, setRequested] = useState(isPending);
  const [err, setErr] = useState<string | null>(null);

  const handleJoin = async () => {
    const result = await joinCommunity(auth, communityId);
    if ("error" in result) {
      setErr(result.error);
    } else {
      setRequested(true);
    }
  };

  const canEnter = isOwner || isMember;

  return (
    <div className="communitySummary" role="listitem">
      <div className="communitySummary-members">
        <Users size={13} />
        <span>{members.length}</span>
      </div>
      <div className="communitySummary-mid">
        {canEnter ? (
          <Link to={`/community/${communityId}`} className="communitySummary-name">
            {name}
          </Link>
        ) : (
          <span className="communitySummary-name">{name}</span>
        )}
        {description && <div className="communitySummary-desc">{description}</div>}
      </div>
      <div className="communitySummary-action">
        {err && <span className="error-message">{err}</span>}
        {isOwner ? (
          <span className="communitySummary-badge">Owner</span>
        ) : isMember ? (
          <span className="communitySummary-badge">Joined</span>
        ) : requested ? (
          <span className="communitySummary-badge">Requested</span>
        ) : (
          <button className="secondary narrow" onClick={handleJoin}>
            Join
          </button>
        )}
      </div>
    </div>
  );
}
