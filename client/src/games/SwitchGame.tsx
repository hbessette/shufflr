import type { StandardCardSuit, SwitchMove, SwitchView } from "@shufflr/shared";
import { useMemo, useState } from "react";
import type { GameProps } from "../util/types.ts";
import CardTableGame from "./CardTableGame.tsx";
import { playersForTable, SUIT_CHOICES, switchValidHandIndices } from "./cardGameUi.ts";

export default function SwitchGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<SwitchView, SwitchMove>) {
  const [pendingAceIndex, setPendingAceIndex] = useState<number | null>(null);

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
    () => (isMyTurn ? switchValidHandIndices(view) : []),
    [isMyTurn, view],
  );

  function playHandIndex(handIndex: number) {
    const card = view.myHand[handIndex];
    if (card.rank === "A") {
      setPendingAceIndex(handIndex);
      return;
    }
    makeMove({ type: "playCard", handIndex });
  }

  function confirmAceSuit(suit: StandardCardSuit) {
    if (pendingAceIndex === null) return;
    makeMove({ type: "playCard", handIndex: pendingAceIndex, declaredSuit: suit });
    setPendingAceIndex(null);
  }

  const canDraw = isMyTurn;

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p style={{ textAlign: "center", color: "var(--color-subtle)", margin: "2rem 0" }}>
          Join this game to play Switch.
        </p>
      </div>
    );
  }

  const dirLabel = view.direction === 1 ? "clockwise" : "counter-clockwise";
  const pendingLabel =
    view.pendingDraw === null || view.pendingDraw === undefined
      ? "None"
      : view.pendingDraw.type === "draw2"
        ? `Draw ${view.pendingDraw.count} (stack 2s)`
        : `Black Jack — draw ${view.pendingDraw.count} or counter`;

  const aceSuitPicker =
    pendingAceIndex !== null ? (
      <div
        className="suitPicker suitPickerBelowHand"
        role="dialog"
        aria-label="Choose suit for Ace"
        data-testid="ace-suit-picker"
      >
        <span>Choose suit for your Ace:</span>
        <div className="suitPickerRow">
          {SUIT_CHOICES.map((suit) => (
            <button
              type="button"
              key={suit}
              className="secondary narrow"
              onClick={() => confirmAceSuit(suit)}
              data-testid={`ace-suit-${suit}`}
            >
              {suit}
            </button>
          ))}
        </div>
        <button type="button" className="secondary narrow" onClick={() => setPendingAceIndex(null)}>
          Cancel
        </button>
      </div>
    ) : null;

  return (
    <div className="cardGameShell" data-testid="switch-game">
      <div className="cardGameMeta">
        <span data-testid="direction">Turn order: {dirLabel}</span>
        <span data-testid="pending-draw"> — Pending: {pendingLabel}</span>
      </div>

      <CardTableGame
        playersInTurnOrder={orderedPlayers}
        currentUser={currentUser}
        currentTurnUsername={currentTurnUsername}
        winnerUsername={winnerUsername}
        myHand={view.myHand}
        handCountsByUsername={handCountsByUsername}
        drawPileCount={view.drawPileCount}
        discardTop={view.discardTop}
        validPlayableHandIndices={pendingAceIndex !== null ? [] : validIndices}
        onDrawCard={canDraw ? () => makeMove({ type: "draw" }) : undefined}
        onPlayHandIndex={isMyTurn && pendingAceIndex === null ? playHandIndex : undefined}
        canInteract={isMyTurn && pendingAceIndex === null}
        handSectionFooter={aceSuitPicker}
      />
    </div>
  );
}
