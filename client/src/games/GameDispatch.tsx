import type { SafeUserInfo, TaggedGameView } from "@shufflr/shared";
import NimGame from "./NimGame.tsx";
import GuessGame from "./GuessGame.tsx";
import CrazyEightsGame from "./CrazyEightsGame.tsx";
import SwitchGame from "./SwitchGame.tsx";
import PresidentGame from "./PresidentGame.tsx";
import EuchreGame from "./EuchreGame.tsx";
import PinochleGame from "./PinochleGame.tsx";
import SpadesGame from "./SpadesGame.tsx";
import GinRummyGame from "./GinRummyGame.tsx";
import { type JSX } from "react";
import useLoginContext from "../hooks/useLoginContext.ts";
import useAuth from "../hooks/useAuth.ts";

interface GameDispatchProps {
  userPlayerIndex: number;
  players: SafeUserInfo[];
  gameId: string;
  view: TaggedGameView;
}

export default function GameDispatch({
  userPlayerIndex,
  gameId,
  players,
  view,
}: GameDispatchProps): JSX.Element {
  const { socket } = useLoginContext();
  const auth = useAuth();

  function makeMove(move: unknown) {
    socket.emit("gameMakeMove", { auth, payload: { gameId, move } });
  }

  const childProps = { userPlayerIndex, players, makeMove };
  switch (view.type) {
    case "nim":
      return <NimGame {...{ ...childProps, view: view.view }} />;
    case "guess":
      return <GuessGame {...{ ...childProps, view: view.view }} />;
    case "crazyEights":
      return <CrazyEightsGame {...{ ...childProps, view: view.view }} />;
    case "switch":
      return <SwitchGame {...{ ...childProps, view: view.view }} />;
    case "president":
      return <PresidentGame {...{ ...childProps, view: view.view }} />;
    case "euchre":
      return <EuchreGame {...{ ...childProps, view: view.view }} />;
    case "pinochle":
      return <PinochleGame {...{ ...childProps, view: view.view }} />;
    case "spades":
      return <SpadesGame {...{ ...childProps, view: view.view }} />;
    case "ginRummy":
      return <GinRummyGame {...{ ...childProps, view: view.view }} />;
  }
}
