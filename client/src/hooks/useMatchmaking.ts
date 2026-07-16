import { useEffect, useRef, useState } from "react";
import type { GameKey } from "@shufflr/shared";
import useAuth from "./useAuth.ts";
import useLoginContext from "./useLoginContext.ts";

export type MatchmakingState = "idle" | "searching" | "matched";

/**
 * Custom hook to manage matchmaking via socket events.
 * @throws if outside a LoginContext
 * @returns an object containing:
 * - `state`: The current matchmaking state ("idle", "searching", or "matched")
 * - `gameId`: The matched game ID (set once matched)
 * - `elapsedSeconds`: Seconds spent searching
 * - `joinQueue`: Joins the matchmaking queue for the given game key
 * - `leaveQueue`: Leaves the matchmaking queue
 */
export default function useMatchmaking() {
  const { socket } = useLoginContext();
  const auth = useAuth();
  const [state, setState] = useState<MatchmakingState>("idle");
  const [gameId, setGameId] = useState<string | null>(null);
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentGameKeyRef = useRef<GameKey | null>(null);

  useEffect(() => {
    const handleMatched = ({ gameId }: { gameId: string }) => {
      setState("matched");
      setGameId(gameId);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    socket.on("matchmakingMatched", handleMatched);

    return () => {
      socket.off("matchmakingMatched", handleMatched);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [socket]);

  function joinQueue(gameKey: GameKey) {
    currentGameKeyRef.current = gameKey;
    socket.emit("matchmakingJoin", { auth, payload: { gameKey, playerCount } });
    setState("searching");
    setElapsedSeconds(0);
    timerRef.current = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
  }

  function leaveQueue() {
    if (currentGameKeyRef.current) {
      socket.emit("matchmakingLeave", { auth, payload: currentGameKeyRef.current });
      currentGameKeyRef.current = null;
    }
    setState("idle");
    setElapsedSeconds(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  return { state, gameId, elapsedSeconds, joinQueue, leaveQueue, setPlayerCount, playerCount };
}
