import "./Game.css";
import { useParams } from "react-router-dom";
import { getGameById } from "../services/gameService.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameInfo } from "@shufflr/shared";
import ChatPanel from "../components/ChatPanel.tsx";
import GameRulesPanel from "../components/GameRulesPanel.tsx";
import GamePanel from "../components/GamePanel.tsx";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import useLoginContext from "../hooks/useLoginContext.ts";
import { reportTimePlayed } from "../services/statsService.ts";
import { ChevronRight, ChevronLeft, MessageSquare } from "lucide-react";

type SideTab = "chat" | "moves" | "rules";

export default function Game() {
  const { gameId } = useParams();
  const [game, setGame] = useState<GameInfo | null>(null);
  const { user } = useLoginContext();
  const enteredAtRef = useRef<number>(0);

  const [chatOpen, setChatOpen] = useState(true);
  const [chatPct, setChatPct] = useState(40);
  const [activeTab, setActiveTab] = useState<SideTab>("chat");
  const dragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ignore = false;
    (async () => {
      const game = await getGameById(gameId!);
      if (ignore || "error" in game) return;
      setGame(game);
    })();
    return () => {
      ignore = true;
    };
  }, [gameId]);

  useEffect(() => {
    if (!game) return;
    enteredAtRef.current = Date.now();
    return () => {
      const seconds = Math.round((Date.now() - enteredAtRef.current) / 1000);
      if (seconds > 0) reportTimePlayed(user.username, game.type, seconds);
    };
  }, [game, user.username]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pct = ((rect.right - e.clientX) / rect.width) * 100;
    setChatPct(Math.max(20, Math.min(60, pct)));
  }, []);

  const handleMouseUp = () => {
    dragging.current = false;
  };

  if (!game) return <LoadingSpinner center />;

  return (
    <div
      className="gameContainer"
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{ "--chat-pct": `${chatPct}%` } as React.CSSProperties}
    >
      <GamePanel key={game.gameId} {...game} />

      <div
        className="game-divider"
        onMouseDown={() => {
          dragging.current = true;
        }}
      >
        <button
          className="game-divider-toggle"
          onClick={() => setChatOpen((v) => !v)}
          aria-label={chatOpen ? "Collapse panel" : "Expand panel"}
        >
          {chatOpen ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          {!chatOpen && <MessageSquare size={13} />}
        </button>
      </div>

      {chatOpen && (
        <div className="game-chat">
          <div className="side-tabs" role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === "chat"}
              className={`side-tab${activeTab === "chat" ? " side-tab--active" : ""}`}
              onClick={() => setActiveTab("chat")}
            >
              Chat
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "moves"}
              className={`side-tab${activeTab === "moves" ? " side-tab--active" : ""}`}
              onClick={() => setActiveTab("moves")}
            >
              Move Log
            </button>
            <button
              role="tab"
              aria-selected={activeTab === "rules"}
              className={`side-tab${activeTab === "rules" ? " side-tab--active" : ""}`}
              onClick={() => setActiveTab("rules")}
            >
              How to Play
            </button>
          </div>
          <div className="side-tab-content" role="tabpanel">
            {activeTab === "chat" && <ChatPanel chatId={game.chat} />}
            {activeTab === "moves" && <ChatPanel chatId={game.chat} view="moves" />}
            {activeTab === "rules" && <GameRulesPanel gameType={game.type} />}
          </div>
        </div>
      )}
    </div>
  );
}
