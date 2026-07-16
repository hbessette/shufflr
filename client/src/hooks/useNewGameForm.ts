import type {
  CrazyEightsOptions,
  EuchreOptions,
  GameKey,
  PresidentOptions,
  GinRummyOptions,
} from "@shufflr/shared";
import {
  crazyEightsDefaultOptions,
  euchreDefaultOptions,
  presidentDefaultOptions,
  ginRummyDefaultOptions,
} from "@shufflr/shared";
import { useState, type SubmitEvent } from "react";
import useAuth from "./useAuth.ts";
import { useNavigate } from "react-router-dom";
import { createGame } from "../services/gameService.ts";

/**
 * Custom hook to manage game creation form logic
 * @throws if outside a LoginContext
 * @returns an object containing
 *  - Form value `gameKey`
 *  - Per-game option states and setters
 *  - Possibly-null error message `err`
 *  - Form handlers `selectGame` and `handleSubmit`
 */
export default function useNewGameForm() {
  const [gameKey, setGameKey] = useState<GameKey | "">("");
  const [presidentOptions, setPresidentOptions] =
    useState<PresidentOptions>(presidentDefaultOptions);
  const [euchreOptions, setEuchreOptions] = useState<EuchreOptions>(euchreDefaultOptions);
  const [ginRummyOptions, setGinRummyOptions] = useState<GinRummyOptions>(ginRummyDefaultOptions);
  const [crazyEightsOptions, setCrazyEightsOptions] =
    useState<CrazyEightsOptions>(crazyEightsDefaultOptions);
  const [err, setErr] = useState<string | null>(null);
  const auth = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (gameKey === "") {
      setErr("Please select a game");
      return;
    }
    setErr(null);

    const options =
      gameKey === "president"
        ? presidentOptions
        : gameKey === "euchre"
          ? euchreOptions
          : gameKey === "ginRummy"
            ? ginRummyOptions
            : gameKey === "crazyEights"
              ? crazyEightsOptions
              : undefined;

    const game = await createGame(auth, gameKey, options);
    if ("error" in game) {
      setErr(game.error);
      return;
    }
    navigate(`/game/${game.gameId}`);
  };

  const selectGame = (key: GameKey): void => {
    setGameKey(key);
    setErr(null);
  };

  return {
    gameKey,
    selectGame,
    presidentOptions,
    setPresidentOptions,
    euchreOptions,
    setEuchreOptions,
    ginRummyOptions,
    setGinRummyOptions,
    crazyEightsOptions,
    setCrazyEightsOptions,
    err,
    handleSubmit,
  };
}
