import { useRef, useState } from "react";
import useAuth from "./useAuth";
import type { LeaderboardSnapshot } from "@shufflr/shared";
import { getLeaderboard, getCommunityLeaderboard } from "../services/leaderboardService.ts";

interface LeaderboardHook {
  leaderboardSnapshot: LeaderboardSnapshot | null;
  fetchLeaderboard: (page: number) => Promise<void>;
  fetchCommunityLeaderboard: (page: number, communityId: string) => Promise<void>;
}

export default function useLeaderboard(): LeaderboardHook {
  const auth = useAuth();
  const [leaderboardSnapshot, setLeaderboardSnapshot] = useState<LeaderboardSnapshot | null>(null);
  const globalCache = useRef<Map<number, LeaderboardSnapshot>>(new Map());
  const communityCache = useRef<Map<string, LeaderboardSnapshot>>(new Map());

  function communityKey(communityId: string, page: number): string {
    return `${communityId}:${page}`;
  }

  function totalPages(snapshot: LeaderboardSnapshot): number {
    return Math.max(1, Math.ceil((snapshot.totalWins?.total ?? 0) / snapshot.pageSize));
  }

  async function fetchLeaderboard(page: number): Promise<void> {
    const cached = globalCache.current.get(page);
    if (cached) {
      setLeaderboardSnapshot(cached);
    } else {
      setLeaderboardSnapshot(null);
    }

    const result = await getLeaderboard(page, auth.username ? auth : undefined);
    if ("error" in result) return;
    globalCache.current.set(page, result);
    setLeaderboardSnapshot(result);

    const maxPage = totalPages(result);
    for (const p of [page - 1, page - 2, page + 1, page + 2]) {
      if (p < 1 || p > maxPage || globalCache.current.has(p)) continue;
      void getLeaderboard(p, auth.username ? auth : undefined).then((r) => {
        if (!("error" in r)) globalCache.current.set(p, r);
      });
    }
  }

  async function fetchCommunityLeaderboard(page: number, communityId: string): Promise<void> {
    const key = communityKey(communityId, page);
    const cached = communityCache.current.get(key);
    if (cached) {
      setLeaderboardSnapshot(cached);
    } else {
      setLeaderboardSnapshot(null);
    }

    const result = await getCommunityLeaderboard(
      communityId,
      page,
      auth.username ? auth : undefined,
    );
    if ("error" in result) return;
    communityCache.current.set(key, result);
    setLeaderboardSnapshot(result);

    const maxPage = totalPages(result);
    for (const p of [page - 1, page - 2, page + 1, page + 2]) {
      if (p < 1 || p > maxPage) continue;
      const k = communityKey(communityId, p);
      if (communityCache.current.has(k)) continue;
      void getCommunityLeaderboard(communityId, p, auth.username ? auth : undefined).then((r) => {
        if (!("error" in r)) communityCache.current.set(communityKey(communityId, p), r);
      });
    }
  }

  return {
    leaderboardSnapshot,
    fetchLeaderboard,
    fetchCommunityLeaderboard,
  };
}
