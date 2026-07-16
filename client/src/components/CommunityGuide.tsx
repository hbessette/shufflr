import "./CommunityGuide.css";
import { useState } from "react";
import { HelpCircle, ChevronDown, ChevronUp } from "lucide-react";

interface GuideSection {
  title: string;
  body: string;
}

const SECTIONS: GuideSection[] = [
  {
    title: "What are Communities?",
    body: "Communities are groups where you and your friends can hang out, chat, and play games together. Each one has a shared chat and a list of members.",
  },
  {
    title: "Joining",
    body: "Browse the Browse tab to find communities. Hit Join on one you like — the owner will get a notification and can accept or reject your request. Once accepted you're in.",
  },
  {
    title: "Creating",
    body: "Click the + New Community button, pick a name and description, and you're done. You're automatically the owner and first member.",
  },
  {
    title: "Lobbies",
    body: "Inside a community you can create a game lobby — just pick a game type and max players. Other members can join the lobby, and the host starts the game whenever everyone's ready.",
  },
  {
    title: "Online Status",
    body: "A green dot next to a member's name means they currently have the community page open. No dot = they're elsewhere.",
  },
];

function GuideSection({ title, body }: GuideSection) {
  const [open, setOpen] = useState(false);
  return (
    <div className="community-guide-section">
      <button
        className="community-guide-section-header"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="community-guide-chevron" data-open={open}>
          ▸
        </span>
        {title}
      </button>
      {open && <div className="community-guide-section-body">{body}</div>}
    </div>
  );
}

/**
 * Collapsible help panel explaining how communities work.
 */
export default function CommunityGuide() {
  const [open, setOpen] = useState(false);

  return (
    <div className="community-guide">
      <button
        className="community-guide-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <HelpCircle size={14} />
        <span className="community-guide-toggle-label">How Communities Work</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="community-guide-body">
          {SECTIONS.map((s) => (
            <GuideSection key={s.title} {...s} />
          ))}
        </div>
      )}
    </div>
  );
}
