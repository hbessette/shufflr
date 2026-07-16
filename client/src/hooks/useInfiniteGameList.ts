import { useCallback, useEffect, useRef, useState } from "react";
import type { GameInfo } from "@shufflr/shared";
import { gameList, type GameListFilters } from "../services/gameService.ts";

interface InfiniteGameList {
  games: GameInfo[];
  isLoading: boolean;
  error: string | null;
  onListScroll: (e: React.UIEvent<HTMLDivElement>) => void;
}

const PAGE_SIZE = 50;
const SCROLL_THRESHOLD = 150;

export default function useInfiniteGameList(filters: GameListFilters): InfiniteGameList {
  const filtersKey = JSON.stringify(filters);

  // Derived-state reset: when filtersKey changes during render, reset synchronously.
  const [prevFiltersKey, setPrevFiltersKey] = useState(filtersKey);
  const [games, setGames] = useState<GameInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pageRef = useRef(0);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const fetchIdRef = useRef(0);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  if (filtersKey !== prevFiltersKey) {
    setPrevFiltersKey(filtersKey);
    setGames([]);
    setIsLoading(true);
    setError(null);
    pageRef.current = 0;
    hasMoreRef.current = true;
    loadingRef.current = false;
  }

  const fetchNext = useCallback(() => {
    if (loadingRef.current || !hasMoreRef.current) return;
    loadingRef.current = true;
    const nextPage = pageRef.current + 1;
    const fetchId = ++fetchIdRef.current;

    const currentFilters: GameListFilters = filtersRef.current;
    gameList({ ...currentFilters, page: nextPage, limit: PAGE_SIZE })
      .then((result) => {
        if (fetchId !== fetchIdRef.current) return;
        loadingRef.current = false;
        setIsLoading(false);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        setGames((prev) => (nextPage === 1 ? result.games : [...prev, ...result.games]));
        hasMoreRef.current = result.hasMore;
        pageRef.current = nextPage;
      })
      .catch(() => {
        if (fetchId !== fetchIdRef.current) return;
        loadingRef.current = false;
        setIsLoading(false);
        setError("Failed to load games.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

  useEffect(() => {
    fetchNext();
  }, [fetchNext]);

  const onListScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - SCROLL_THRESHOLD) {
        if (!loadingRef.current && hasMoreRef.current) {
          setIsLoading(true);
          fetchNext();
        }
      }
    },
    [fetchNext],
  );

  return { games, isLoading, error, onListScroll };
}
