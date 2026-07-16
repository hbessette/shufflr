import { useEffect, useState } from "react";
import useLeaderboard from "../hooks/useLeaderboard";
import useAuth from "../hooks/useAuth";
import LeaderboardView from "../components/LeaderboardView";

export default function Leaderboard() {
  const { leaderboardSnapshot, fetchLeaderboard } = useLeaderboard();
  const { username: currentUser } = useAuth();
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    void fetchLeaderboard(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return (
    <div className="content">
      <div className="spacedSection">
        <h2>Leaderboard</h2>
        <LeaderboardView
          leaderboardSnapshot={leaderboardSnapshot}
          currentUser={currentUser}
          page={page}
          setPage={setPage}
        />
      </div>
    </div>
  );
}
