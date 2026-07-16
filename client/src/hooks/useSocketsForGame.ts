import { useEffect, useRef, useState } from "react";
import useAuth from "./useAuth.ts";
import type { GamePlayInfo, SafeUserInfo, TaggedGameView } from "@shufflr/shared";
import useLoginContext from "./useLoginContext.ts";

function stripForPlayerFlag(payload: TaggedGameView & { forPlayer: boolean }): TaggedGameView {
  const { forPlayer: _forPlayer, ...view } = payload;
  return view;
}

/**
 * Custom hook to manage socket connection for a game
 * @throws if outside a LoginContext
 * @returns an object containing:
 * - `hasWatched`: Boolean that goes from false to true once the server has
 *   acknowledged the socket connection request
 * - `players`: The current list of game players.
 * - `userPlayerIndex`: The index of the current user in the `players` array,
 *   or null if the user is not a player
 * - `view`: The current game view for this user
 * - `joinGame`: Joins the game (if not started)
 * - `startGame`: Start the game (once joined)
 */
export default function useSocketsForGame(
  gameId: string,
  initialPlayers: SafeUserInfo[],
  initialIsDone = false,
) {
  const { user, socket } = useLoginContext();
  const auth = useAuth();
  const [view, setView] = useState<null | TaggedGameView>(null);
  const [hasWatched, setHasWatched] = useState<boolean>(false);
  const [players, setPlayers] = useState<SafeUserInfo[]>(initialPlayers);
  const [isDone, setIsDone] = useState<boolean>(initialIsDone);
  const [rematchGameId, setRematchGameId] = useState<string | null>(null);
  const userPlayerIndex = players.findIndex(({ username }) => username === user.username);

  /** Updated synchronously in socket handlers so gameStateUpdated cannot race React render. */
  const playersRef = useRef<SafeUserInfo[]>(initialPlayers);

  useEffect(() => {
    playersRef.current = initialPlayers;
  }, [initialPlayers]);

  useEffect(() => {
    const handleWatched = (game: GamePlayInfo) => {
      if (game.gameId !== gameId) return;
      socket.off("gameWatched", handleWatched);
      playersRef.current = game.players;
      setHasWatched(true);
      setPlayers(game.players);
      setView(game.view);
    };

    const handlePlayersUpdated = (newPlayers: SafeUserInfo[]) => {
      playersRef.current = newPlayers;
      setPlayers(newPlayers);
    };

    const handleStateUpdated = (
      payload: TaggedGameView & { forPlayer: boolean; isDone: boolean },
    ) => {
      if (!payload) return;
      const idx = playersRef.current.findIndex(({ username }) => username === user.username);
      if (idx >= 0 && payload.forPlayer === false) return;
      setView(stripForPlayerFlag(payload));
      if (payload.isDone) setIsDone(true);
    };

    const handleRematched = ({ newGameId }: { newGameId: string }) => {
      setRematchGameId(newGameId);
    };

    socket.on("gameWatched", handleWatched);
    socket.on("gamePlayersUpdated", handlePlayersUpdated);
    socket.on("gameStateUpdated", handleStateUpdated);
    socket.on("gameRematched", handleRematched);
    socket.emit("gameWatch", { auth, payload: gameId });

    return () => {
      socket.off("gameWatched", handleWatched);
      socket.off("gamePlayersUpdated", handlePlayersUpdated);
      socket.off("gameStateUpdated", handleStateUpdated);
      socket.off("gameRematched", handleRematched);
    };
  }, [gameId, socket, user.username, auth]);

  function joinGame() {
    socket.emit("gameJoinAsPlayer", { auth, payload: gameId });
  }

  function startGame() {
    socket.emit("gameStart", { auth, payload: gameId });
  }

  function addBots(count: number) {
    socket.emit("gameAddBots", { auth, payload: { gameId, count } });
  }

  function removeBots(count: number) {
    socket.emit("gameRemoveBots", { auth, payload: { gameId, count } });
  }

  function swapSeats(indexA: number, indexB: number) {
    socket.emit("gameSwapSeats", { auth, payload: { gameId, indexA, indexB } });
  }

  return {
    hasWatched,
    players,
    userPlayerIndex,
    isDone,
    rematchGameId,
    view,
    joinGame,
    startGame,
    addBots,
    removeBots,
    swapSeats,
  };
}
