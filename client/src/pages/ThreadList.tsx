import "./ThreadList.css";
import { useNavigate } from "react-router-dom";
import ThreadSummaryView from "../components/ThreadSummaryView.tsx";
import useThreadList from "../hooks/useThreadList.ts";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import { MessageSquare, Plus } from "lucide-react";

export default function ThreadList() {
  const threadList = useThreadList();
  const navigate = useNavigate();

  return (
    <div className="threadlist-page">
      <div className="threadlist-toolbar">
        <h2 className="threadlist-title">Forum</h2>
        <button className="primary narrow" onClick={() => navigate("/forum/post/new")}>
          <Plus size={15} /> New Post
        </button>
      </div>

      <div className="threadlist-card">
        <div className="threadlist-card-header">
          <MessageSquare size={15} />
          <span>Threads</span>
          {Array.isArray(threadList) && (
            <span className="threadlist-count">{threadList.length}</span>
          )}
        </div>
        {threadList === null ? (
          <LoadingSpinner center />
        ) : !Array.isArray(threadList) ? (
          <div className="threadlist-empty">{threadList.message}</div>
        ) : (
          <div role="list">
            {threadList.map((thread) => (
              <ThreadSummaryView {...thread} key={thread.threadId.toString()} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
