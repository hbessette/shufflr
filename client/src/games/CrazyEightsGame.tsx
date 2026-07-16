import type { CrazyEightsMove, CrazyEightsView, StandardCardSuit } from "@shufflr/shared";
import { useMemo, useState } from "react";
import type { GameProps } from "../util/types.ts";
import CardTableGame from "./CardTableGame.tsx";
import { crazyEightsValidHandIndices, playersForTable, SUIT_CHOICES } from "./cardGameUi.ts";

export default function CrazyEightsGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<CrazyEightsView, CrazyEightsMove>) {
  const [pendingEightIndex, setPendingEightIndex] = useState<number | null>(null);

  const orderedPlayers = useMemo(
    () => playersForTable(players, userPlayerIndex),
    [players, userPlayerIndex],
  );
  const currentUser = players[userPlayerIndex];

  const currentTurnUsername =
    userPlayerIndex >= 0 ? (players[view.currentPlayer]?.username ?? "") : "";
  const winnerUsername =
    view.winner !== null && view.winner >= 0 ? players[view.winner]?.username : undefined;

  const handCountsByUsername = useMemo(
    () => Object.fromEntries(players.map((p, i) => [p.username, view.handCounts[i] ?? 0])),
    [players, view.handCounts],
  );

  const isMyTurn =
    userPlayerIndex >= 0 && view.currentPlayer === userPlayerIndex && view.winner === null;
  const validIndices = useMemo(
    () => (isMyTurn ? crazyEightsValidHandIndices(view) : []),
    [isMyTurn, view],
  );

  function playHandIndex(handIndex: number) {
    const card = view.myHand[handIndex];
    if (card.rank === "8") {
      setPendingEightIndex(handIndex);
      return;
    }
    makeMove({ type: "playCard", handIndex });
  }

  function confirmDeclaredSuit(suit: StandardCardSuit) {
    if (pendingEightIndex === null) return;
    makeMove({ type: "playCard", handIndex: pendingEightIndex, declaredSuit: suit });
    setPendingEightIndex(null);
  }

  const canDraw = isMyTurn;

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p style={{ textAlign: "center", color: "var(--color-subtle)", margin: "2rem 0" }}>
          Join this game to play Crazy Eights.
        </p>
      </div>
    );
  }

  const suitPicker =
    pendingEightIndex !== null ? (
      <div
        className="suitPicker suitPickerBelowHand"
        role="dialog"
        aria-label="Choose suit declared for 8"
        data-testid="suit-picker"
      >
        <span>Choose suit for your 8:</span>
        <div className="suitPickerRow">
          {SUIT_CHOICES.map((suit) => (
            <button
              type="button"
              key={suit}
              className="secondary narrow"
              onClick={() => confirmDeclaredSuit(suit)}
              data-testid={`suit-${suit}`}
            >
              {suit}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="secondary narrow"
          onClick={() => setPendingEightIndex(null)}
        >
          Cancel
        </button>
      </div>
    ) : null;

  return (
    <div className="cardGameShell" data-testid="crazy-eights-game">
      <CardTableGame
        playersInTurnOrder={orderedPlayers}
        currentUser={currentUser}
        currentTurnUsername={currentTurnUsername}
        winnerUsername={winnerUsername}
        myHand={view.myHand}
        handCountsByUsername={handCountsByUsername}
        drawPileCount={view.drawPileCount}
        discardTop={view.discardTop}
        validPlayableHandIndices={pendingEightIndex !== null ? [] : validIndices}
        onDrawCard={canDraw ? () => makeMove({ type: "draw" }) : undefined}
        onPlayHandIndex={isMyTurn && pendingEightIndex === null ? playHandIndex : undefined}
        canInteract={isMyTurn && pendingEightIndex === null}
        handSectionFooter={suitPicker}
      />
    </div>
  );
}
