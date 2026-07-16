import type { GameInfo } from "@shufflr/shared";
import { useEffect, useState } from "react";
import { gameList } from "../services/gameService.ts";

/**
 * Fetches the first page of games from the server, optionally filtered by
 * username and capped at maxGames. Intended for small fixed-size displays
 * such as the home dashboard. For the full paginated game list use
 * useInfiniteGameList instead.
 */
export default function useGameList(
  maxGames?: number,
  username?: string,
): null | { message: string } | GameInfo[] {
  const [games, setGames] = useState<GameInfo[] | { message: string } | null>(null);

  useEffect(() => {
    void gameList({ page: 1, limit: maxGames ?? 20, player: username }).then((result) => {
      if ("error" in result) {
        setGames({ message: `Error: ${result.error}` });
      } else if (result.games.length === 0) {
        setGames({ message: "No games found..." });
      } else {
        setGames(result.games);
      }
    });
  }, [maxGames, username]);

  return games;
}
