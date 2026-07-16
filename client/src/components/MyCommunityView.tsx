import "./MyCommunityView.css";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { CommunityInfo } from "@shufflr/shared";
import useAuth from "../hooks/useAuth.ts";
import { leaveCommunity } from "../services/communityService.ts";
import { Users } from "lucide-react";

/**
 * Renders a single community in the "my communities" list, with a link to
 * the community page and a leave button for non-owners
 */
export default function MyCommunityView({
  communityId,
  name,
  description,
  owner,
  members,
}: CommunityInfo) {
  const auth = useAuth();
  const { username } = auth;
  const isOwner = owner.username === username;

  const [left, setLeft] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleLeave = async () => {
    const result = await leaveCommunity(auth, communityId);
    if ("error" in result) {
      setErr(result.error);
    } else {
      setLeft(true);
    }
  };

  if (left) return null;

  return (
    <div className="myCommunityItem" role="listitem">
      <div className="myCommunityItem-members">
        <Users size={13} />
        <span>{members.length}</span>
      </div>
      <div className="myCommunityItem-mid">
        <Link to={`/community/${communityId}`} className="myCommunityItem-name">
          {name}
        </Link>
        {description && <div className="myCommunityItem-desc">{description}</div>}
      </div>
      <div className="myCommunityItem-action">
        {err && <span className="error-message">{err}</span>}
        {isOwner ? (
          <span className="myCommunityItem-badge">Owner</span>
        ) : (
          <button className="secondary narrow" onClick={handleLeave}>
            Leave
          </button>
        )}
      </div>
    </div>
  );
}
