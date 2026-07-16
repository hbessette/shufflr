import type { GinRummyMove, GinRummyView, PlayingCard } from "@shufflr/shared";
import { useMemo, useState } from "react";
import type { GameProps } from "../util/types.ts";
import CardTableGame from "./CardTableGame.tsx";
import { playersForTable } from "./cardGameUi.ts";

const suitIcons: Record<string, string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};

function cardLabel(card: PlayingCard): string {
  return `${card.rank}${suitIcons[card.suit] ?? card.suit}`;
}

export default function GinRummyGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<GinRummyView, GinRummyMove>) {
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);

  const orderedPlayers = useMemo(
    () => playersForTable(players, userPlayerIndex),
    [players, userPlayerIndex],
  );

  const isMyTurn =
    userPlayerIndex >= 0 && view.currentPlayer === view.myIndex && view.phase !== "finished";

  const currentUser = players[userPlayerIndex];
  const currentTurnUsername =
    userPlayerIndex >= 0 ? (players[view.currentPlayer]?.username ?? "") : "";

  // Reset selection when turn/phase changes
  const selectionScope = `${view.phase}|${view.currentPlayer}|${view.myHand.length}`;
  const [prevScope, setPrevScope] = useState(selectionScope);
  if (selectionScope !== prevScope) {
    setPrevScope(selectionScope);
    setSelectedCardIndex(null);
  }

  const winnerUsername = useMemo(() => {
    if (view.phase !== "finished") return undefined;
    const r = view.lastRoundResult;
    if (!r) return undefined;
    if (view.scores[0] === view.scores[1]) return undefined; // draw
    const winIdx = view.scores[0] > view.scores[1] ? 0 : 1;
    if (winIdx === view.myIndex) return currentUser?.username;
    return players[1 - view.myIndex]?.username;
  }, [view.phase, view.scores, view.lastRoundResult, view.myIndex, currentUser, players]);

  // During discard phase, highlighted indices are the valid cards to discard/knock
  const validPlayableHandIndices = useMemo(() => {
    if (!isMyTurn) return [];
    if (view.phase === "discard") return view.myHand.map((_, i) => i);
    return [];
  }, [isMyTurn, view]);

  function getHandCardUi({
    handIndex,
    defaultClassName,
  }: {
    card: PlayingCard;
    handIndex: number;
    defaultDisabled: boolean;
    defaultTitle: string;
    defaultClassName: string;
  }) {
    if (view.phase !== "discard" || !isMyTurn) {
      // Show meld highlighting in draw phase (non-interactive)
      if (view.myMeldedHandIndices.includes(handIndex)) {
        return { className: `${defaultClassName} handCardMelded`.trim() };
      }
      return {};
    }
    const selected = selectedCardIndex === handIndex;
    const isMelded = view.myMeldedHandIndices.includes(handIndex);
    let className = defaultClassName;
    if (selected) className += " handCardSelected";
    else if (isMelded) className += " handCardMelded";
    return {
      className: className.trim(),
      title: selected ? "Deselect card" : "Select card to discard or knock",
      disabled: false,
      onClick: () => setSelectedCardIndex(selected ? null : handIndex),
    };
  }

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p style={{ textAlign: "center", color: "var(--color-subtle)", margin: "2rem 0" }}>
          Join this game to play Gin Rummy.
        </p>
      </div>
    );
  }

  const myName = currentUser?.display ?? "You";
  const oppName = players[1 - view.myIndex]?.display ?? "Opponent";

  // ── Score board ─────────────────────────────────────────────────────────────
  const scoreBoard = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "1.25rem",
        padding: "0.6rem 1rem",
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: "0.4rem",
        marginTop: "0.65rem",
      }}
      data-testid="ginrummy-scoreboard"
    >
      <div
        style={{
          textAlign: "center",
          fontWeight: 800,
          color: "var(--color-primary)",
        }}
      >
        <div style={{ fontSize: "0.7rem", color: "var(--color-subtle)", marginBottom: "0.1rem" }}>
          {myName}
        </div>
        <div style={{ fontSize: "1.5rem", lineHeight: 1 }}>{view.scores[view.myIndex]}</div>
        <div style={{ fontSize: "0.65rem", color: "var(--color-subtle)" }}>/ 100</div>
      </div>
      <div style={{ color: "var(--color-subtle)", fontSize: "0.9rem" }}>vs</div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "0.7rem", color: "var(--color-subtle)", marginBottom: "0.1rem" }}>
          {oppName}
        </div>
        <div style={{ fontSize: "1.5rem", lineHeight: 1 }}>{view.scores[1 - view.myIndex]}</div>
        <div style={{ fontSize: "0.65rem", color: "var(--color-subtle)" }}>/ 100</div>
      </div>
      <div
        style={{
          borderLeft: "1px solid var(--color-border)",
          paddingLeft: "1rem",
          fontSize: "0.75rem",
          color: "var(--color-subtle)",
          textAlign: "center",
        }}
      >
        <div>DW: {view.myDeadwoodValue}</div>
        <div>Opp: {view.opponentHandCount} cards</div>
        <div>Stock: {view.drawPileCount}</div>
      </div>
    </div>
  );

  // ── Last round result ────────────────────────────────────────────────────────
  const lastResult = view.lastRoundResult;
  const roundResult = lastResult && (
    <div
      style={{
        padding: "0.5rem 1rem",
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: "0.4rem",
        marginTop: "0.5rem",
        fontSize: "0.8rem",
        color: "var(--color-subtle)",
      }}
      data-testid="ginrummy-round-result"
    >
      {lastResult.isGin ? (
        <strong>Gin!</strong>
      ) : lastResult.roundWinner !== lastResult.knocker ? (
        <strong>Undercut!</strong>
      ) : (
        <strong>Knock</strong>
      )}
      {" — "}
      {players[lastResult.roundWinner]?.display ?? `P${lastResult.roundWinner + 1}`} scored{" "}
      {lastResult.pointsScored} pts (knocker DW: {lastResult.knockerDeadwoodValue}, opp DW:{" "}
      {lastResult.opponentDeadwoodValue})
    </div>
  );

  // ── Phase controls ───────────────────────────────────────────────────────────
  const canKnock =
    selectedCardIndex !== null && view.knockableHandIndices.includes(selectedCardIndex);

  const phaseControls = (
    <div className="suitPicker suitPickerBelowHand" data-testid="ginrummy-controls">
      {view.phase === "draw" && (
        <div>
          {isMyTurn ? (
            <>
              <span>Your turn — draw a card to continue.</span>
              <div className="suitPickerRow">
                <button
                  type="button"
                  className="primary narrow"
                  onClick={() => makeMove({ type: "drawDiscard" })}
                  disabled={view.discardTop === null}
                  data-testid="draw-discard"
                >
                  Draw from Discard{view.discardTop ? ` (${cardLabel(view.discardTop)})` : ""}
                </button>
              </div>
            </>
          ) : (
            <span>{currentTurnUsername} is drawing.</span>
          )}
        </div>
      )}

      {view.phase === "discard" && (
        <div>
          {isMyTurn ? (
            <>
              <span>
                Select a card to discard
                {view.drewFromDiscard ? " (cannot re-discard drawn card)" : ""}.
                {view.myDeadwoodValue <= 10 && " You may knock!"}
              </span>
              <div className="suitPickerRow">
                <button
                  type="button"
                  className="primary narrow"
                  disabled={selectedCardIndex === null}
                  onClick={() => {
                    if (selectedCardIndex !== null) {
                      makeMove({ type: "discard", handIndex: selectedCardIndex });
                      setSelectedCardIndex(null);
                    }
                  }}
                  data-testid="discard-card"
                >
                  Discard
                </button>
                {canKnock && (
                  <button
                    type="button"
                    className="secondary narrow"
                    onClick={() => {
                      if (selectedCardIndex !== null) {
                        makeMove({ type: "knock", handIndex: selectedCardIndex });
                        setSelectedCardIndex(null);
                      }
                    }}
                    data-testid="knock"
                  >
                    Knock!
                  </button>
                )}
              </div>
            </>
          ) : (
            <span>{currentTurnUsername} is discarding.</span>
          )}
        </div>
      )}

      {view.phase === "finished" && (
        <span>
          Game over! {view.scores[0] > view.scores[1] ? players[0]?.display : players[1]?.display}{" "}
          wins! Final: {players[0]?.display} {view.scores[0]} – {players[1]?.display}{" "}
          {view.scores[1]}
        </span>
      )}
    </div>
  );

  return (
    <div className="cardGameShell" data-testid="ginrummy-game">
      <CardTableGame
        playersInTurnOrder={orderedPlayers}
        currentUser={currentUser}
        currentTurnUsername={currentTurnUsername}
        winnerUsername={winnerUsername}
        dealerUsername={players[view.dealer]?.username}
        myHand={view.myHand}
        handCountsByUsername={Object.fromEntries(
          players.map((p, i) => [
            p.username,
            i === view.myIndex ? view.myHand.length : view.opponentHandCount,
          ]),
        )}
        drawPileCount={view.drawPileCount}
        discardTop={view.discardTop ?? undefined}
        validPlayableHandIndices={validPlayableHandIndices}
        onDrawCard={
          isMyTurn && view.phase === "draw" ? () => makeMove({ type: "drawStock" }) : undefined
        }
        canInteract={isMyTurn && view.phase !== "finished"}
        getHandCardUi={getHandCardUi}
        handSectionFooter={
          <>
            {scoreBoard}
            {roundResult}
            {phaseControls}
          </>
        }
      />
    </div>
  );
}
