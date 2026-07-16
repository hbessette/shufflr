import "./ThreadPage.css";
import { useParams } from "react-router-dom";
import useThreadInfo from "../hooks/useThreadInfo.ts";
import NewForumComment from "../components/NewForumComment.tsx";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import useTimeSince from "../hooks/useTimeSince.ts";
import UserLink from "../components/UserLink.tsx";
import { MessageSquare } from "lucide-react";

export default function ThreadPage() {
  const formatTimeSince = useTimeSince();
  const { threadId } = useParams();

  const { threadInfo, setThread } = useThreadInfo(threadId!);

  return (
    <div className="thread-page">
      {threadInfo === null ? (
        <LoadingSpinner center />
      ) : "message" in threadInfo ? (
        <div className="thread-error">{threadInfo.message}</div>
      ) : (
        <>
          <div className="thread-post">
            <h2 className="thread-title">{threadInfo.title}</h2>
            <div className="thread-body">{threadInfo.text}</div>
            <div className="thread-post-meta">
              Posted by <UserLink user={threadInfo.createdBy} /> ·{" "}
              {formatTimeSince(threadInfo.createdAt)}
            </div>
          </div>

          <div className="thread-comments-section">
            <div className="thread-comments-header">
              <MessageSquare size={15} />
              <span>Replies</span>
              <span className="thread-comments-count">{threadInfo.comments.length}</span>
            </div>

            {threadInfo.comments.length > 0 && (
              <div className="thread-comments" role="list">
                {threadInfo.comments.map(({ commentId, text, createdBy, createdAt, editedAt }) => (
                  <div className="thread-comment" role="listitem" key={commentId}>
                    <div className="thread-comment-body">{text}</div>
                    <div className="thread-comment-meta">
                      <UserLink user={createdBy} />
                      {createdBy.username === threadInfo.createdBy.username && (
                        <span className="thread-op-badge">OP</span>
                      )}
                      <span>·</span>
                      <span>{formatTimeSince(createdAt)}</span>
                      {editedAt && (
                        <span className="thread-edited">edited {formatTimeSince(editedAt)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="thread-reply-form">
              <NewForumComment
                firstPost={threadInfo.comments.length === 0}
                threadId={threadInfo.threadId.toString()}
                setThread={setThread}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
