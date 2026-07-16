import "./ThreadSummaryView.css";
import { NavLink } from "react-router-dom";
import type { ThreadSummary } from "@shufflr/shared";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "./UserLink.tsx";
import { MessageSquare } from "lucide-react";

/**
 * Summarizes information for a single thread as part of a list of threads
 */
export default function ThreadSummaryView({
  threadId,
  createdBy,
  createdAt,
  title,
  comments,
}: ThreadSummary) {
  const timeSince = useTimeSince();

  return (
    <NavLink to={`/forum/post/${threadId}`} className="threadSummary" role="listitem">
      <div className="threadSummary-replies">
        <MessageSquare size={13} />
        <span>{comments}</span>
      </div>
      <span className="threadSummary-title">{title}</span>
      <div className="threadSummary-meta">
        <UserLink user={createdBy} capitalize /> · {timeSince(createdAt)}
      </div>
    </NavLink>
  );
}
