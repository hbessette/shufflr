import "./Home.css";
import useThreadList from "../hooks/useThreadList.ts";
import ThreadSummaryView from "../components/ThreadSummaryView.tsx";
import { useNavigate } from "react-router-dom";
import useGameList from "../hooks/useGameList.ts";
import GameSummaryView from "../components/GameSummaryView.tsx";
import StatsPanel from "../components/StatsPanel.tsx";
import HomeAchievements from "../components/HomeAchievements.tsx";
import LoadingSpinner from "../components/LoadingSpinner.tsx";
import useLoginContext from "../hooks/useLoginContext.ts";
import useAuth from "../hooks/useAuth.ts";
import { Gamepad2, MessageSquare, Plus, Swords, BarChart2 } from "lucide-react";

export default function Home() {
  const { user } = useLoginContext();
  const threadList = useThreadList(4);
  const gameList = useGameList(4, user.username);
  const navigate = useNavigate();
  const auth = useAuth();

  return (
    <div className="home">
      <div className="home-section">
        <div className="home-section-header">
          <Gamepad2 size={20} />
          <h2>Your Recent Games</h2>
        </div>
        {gameList === null ? (
          <LoadingSpinner center />
        ) : "message" in gameList ? (
          <div className="home-empty">{gameList.message}</div>
        ) : (
          <div className="home-list">
            {gameList.map((game) => (
              <GameSummaryView {...game} key={game.gameId.toString()} />
            ))}
          </div>
        )}
        <div className="home-actions">
          <button className="primary narrow" onClick={() => navigate("/game/new")}>
            <Plus size={15} /> New Game
          </button>
          <button className="secondary narrow" onClick={() => navigate("/matchmaking")}>
            <Swords size={15} /> Find Match
          </button>
        </div>
      </div>

      <div className="home-section">
        <div className="home-section-header">
          <MessageSquare size={20} />
          <h2>Recent Forum Posts</h2>
        </div>
        {threadList === null ? (
          <LoadingSpinner center />
        ) : "message" in threadList ? (
          <div className="home-empty">{threadList.message}</div>
        ) : (
          <div className="home-list">
            {threadList.map((thread) => (
              <ThreadSummaryView {...thread} key={thread.threadId.toString()} />
            ))}
          </div>
        )}
        <div className="home-actions">
          <button className="primary narrow" onClick={() => navigate("/forum/post/new")}>
            <Plus size={15} /> New Post
          </button>
        </div>
      </div>

      <div className="home-section home-section-stats">
        <div className="home-section-header">
          <BarChart2 size={20} />
          <h2>Your Stats</h2>
        </div>
        <div className="home-stats-body">
          <StatsPanel
            username={user.username}
            isOwner
            auth={auth}
            showPrivacyToggle={false}
            showHeading={false}
          />
        </div>
      </div>

      <HomeAchievements username={user.username} />
    </div>
  );
}
