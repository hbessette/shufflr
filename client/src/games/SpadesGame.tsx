import type { SpadesMove, SpadesView, PlayingCard } from "@shufflr/shared";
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

/**
 * Returns the hand indices the current player may legally play.
 * During the bidding phase, always returns [] (no cards are playable).
 */
function validPlayIndices(view: SpadesView): number[] {
  if (view.phase !== "playing") return [];

  const hand = view.myHand;

  if (view.ledSuit !== null) {
    // Must follow suit if possible
    const followIndices = hand
      .map((c, i) => (c.suit === view.ledSuit ? i : -1))
      .filter((i) => i >= 0);
    return followIndices.length > 0 ? followIndices : hand.map((_, i) => i);
  }

  // Leading — cannot lead spades unless broken or holding only spades
  const onlySpades = hand.every((c) => c.suit === "spades");
  if (view.spadesBroken || onlySpades) return hand.map((_, i) => i);
  return hand.map((c, i) => (c.suit !== "spades" ? i : -1)).filter((i) => i >= 0);
}

function formatBid(bid: number | null): string {
  if (bid === null) return "?";
  return bid === 0 ? "Nil" : String(bid);
}

export default function SpadesGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<SpadesView, SpadesMove>) {
  const [bidAmount, setBidAmount] = useState(3);

  const orderedPlayers = useMemo(
    () => playersForTable(players, userPlayerIndex),
    [players, userPlayerIndex],
  );

  const currentUser = players[userPlayerIndex];
  const currentTurnUsername =
    userPlayerIndex >= 0 ? (players[view.currentPlayer]?.username ?? "") : "";

  const isMyTurn =
    userPlayerIndex >= 0 && view.currentPlayer === userPlayerIndex && view.phase !== "finished";

  const myTeam = userPlayerIndex >= 0 ? (userPlayerIndex % 2 === 0 ? 0 : 1) : -1;

  const handCountsByUsername = useMemo(
    () => Object.fromEntries(players.map((p, i) => [p.username, view.handCounts[i] ?? 0])),
    [players, view.handCounts],
  );

  const validPlayableHandIndices = useMemo(() => {
    if (!isMyTurn) return [];
    return validPlayIndices(view);
  }, [isMyTurn, view]);

  function onPlayHandIndex(handIndex: number) {
    if (view.phase === "playing" && isMyTurn) {
      makeMove({ type: "playCard", handIndex });
    }
  }

  // Show the trick leader's card on the discard pile to indicate led suit
  const discardTop = useMemo(() => {
    if (view.phase !== "playing") return undefined;
    return view.currentTrick[view.trickLeader] ?? undefined;
  }, [view]);

  const discardBadge = useMemo(() => {
    if (view.phase !== "playing") return undefined;
    const played = view.currentTrick.filter((c) => c !== null).length;
    return played > 0 ? `${played}/4` : undefined;
  }, [view]);

  const winnerUsername = useMemo(() => {
    if (view.phase !== "finished") return undefined;
    const winTeam = view.scores[0] >= view.scores[1] ? 0 : 1;
    if (myTeam === winTeam) return players[userPlayerIndex]?.username;
    return players[winTeam]?.username;
  }, [view.phase, view.scores, myTeam, userPlayerIndex, players]);

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p style={{ textAlign: "center", color: "var(--color-subtle)", margin: "2rem 0" }}>
          Join this game to play Spades.
        </p>
      </div>
    );
  }

  const team0name = `${players[0]?.display ?? "P1"} & ${players[2]?.display ?? "P3"}`;
  const team1name = `${players[1]?.display ?? "P2"} & ${players[3]?.display ?? "P4"}`;

  // Per-player bid + tricks rows (shown during playing and finished)
  const trickCards = players.map((p, i) => {
    const card = view.currentTrick[i];
    return `${p.display ?? `P${i + 1}`}: ${card ? cardLabel(card) : "—"}`;
  });

  // ── Score board ────────────────────────────────────────────────────────────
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
      data-testid="spades-scoreboard"
    >
      {([0, 1] as const).map((team) => {
        const isMyTeam = myTeam === team;
        const teamName = team === 0 ? team0name : team1name;
        const score = view.scores[team];
        const bagCount = view.bags[team];
        const p0 = team;
        const p1 = team + 2;
        const bid0 = view.bids[p0];
        const bid1 = view.bids[p1];
        const tricks0 = view.tricksWon[p0];
        const tricks1 = view.tricksWon[p1];
        const teamBid =
          bid0 !== null && bid1 !== null ? (bid0 === 0 ? 0 : bid0) + (bid1 === 0 ? 0 : bid1) : null;
        const teamTricks = tricks0 + tricks1;

        return (
          <div
            key={team}
            style={{
              textAlign: "center",
              fontWeight: isMyTeam ? 800 : 400,
              color: isMyTeam ? "var(--color-primary)" : "var(--color-text)",
            }}
          >
            <div
              style={{ fontSize: "0.7rem", color: "var(--color-subtle)", marginBottom: "0.1rem" }}
            >
              {teamName}
            </div>
            <div style={{ fontSize: "1.5rem", lineHeight: 1 }}>{score}</div>
            <div style={{ fontSize: "0.65rem", color: "var(--color-subtle)" }}>/ 200</div>
            {bagCount > 0 && (
              <div style={{ fontSize: "0.65rem", color: "var(--color-subtle)" }}>
                {bagCount} bag{bagCount !== 1 ? "s" : ""}
              </div>
            )}
            {view.phase !== "bidding" && (
              <div
                style={{ fontSize: "0.7rem", color: "var(--color-subtle)", marginTop: "0.2rem" }}
              >
                {formatBid(bid0)} + {formatBid(bid1)}
                {teamBid !== null ? ` = ${teamBid} bid` : ""}
                {" · "}
                {teamTricks} won
              </div>
            )}
          </div>
        );
      })}

      {/* Spades broken indicator */}
      <div
        style={{
          borderLeft: "1px solid var(--color-border)",
          paddingLeft: "1rem",
          fontSize: "0.75rem",
          color: "var(--color-subtle)",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: "1.1rem" }}>♠</div>
        <div>always trump</div>
        {view.phase === "playing" && (
          <div
            style={{
              fontSize: "0.65rem",
              marginTop: "0.1rem",
              color: view.spadesBroken ? "var(--color-primary)" : "var(--color-subtle)",
            }}
          >
            {view.spadesBroken ? "spades broken" : "spades unbroken"}
          </div>
        )}
      </div>
    </div>
  );

  // ── Bidding display panel (who has bid what) ───────────────────────────────
  const bidsDisplay =
    view.phase === "bidding" ? (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "1rem",
          fontSize: "0.8rem",
          color: "var(--color-subtle)",
          marginTop: "0.4rem",
        }}
      >
        {players.map((p, i) => (
          <span key={p.username}>
            {p.display ?? p.username}: {formatBid(view.bids[i])}
          </span>
        ))}
      </div>
    ) : null;

  // ── Phase controls ─────────────────────────────────────────────────────────
  const phaseControls = (
    <div className="suitPicker suitPickerBelowHand" data-testid="spades-controls">
      {/* BIDDING */}
      {view.phase === "bidding" && (
        <div>
          <span>
            {isMyTurn
              ? "Your turn to bid — 0 bids Nil (you take no tricks):"
              : `Waiting for ${players[view.currentPlayer]?.display ?? "opponent"} to bid…`}
          </span>
          {isMyTurn && (
            <div className="suitPickerRow" style={{ marginTop: "0.4rem" }}>
              <select
                value={bidAmount}
                onChange={(e) => setBidAmount(Number(e.target.value))}
                style={{
                  padding: "0.3rem 0.5rem",
                  borderRadius: "0.3rem",
                  border: "1px solid var(--color-border)",
                  background: "var(--color-surface)",
                  color: "var(--color-text)",
                  fontSize: "0.875rem",
                }}
                data-testid="bid-select"
              >
                {Array.from({ length: 14 }, (_, i) => (
                  <option key={i} value={i}>
                    {i === 0 ? "0 — Nil" : String(i)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="primary narrow"
                onClick={() => makeMove({ type: "bid", amount: bidAmount })}
                data-testid="bid-submit"
              >
                Bid {bidAmount === 0 ? "Nil" : bidAmount}
              </button>
            </div>
          )}
        </div>
      )}

      {/* PLAYING */}
      {view.phase === "playing" && (
        <div>
          <span>
            Current trick:{" "}
            {view.currentTrick.every((c) => c === null)
              ? `${players[view.trickLeader]?.display ?? `P${view.trickLeader + 1}`} leads`
              : trickCards.join(" | ")}
          </span>
          <br />
          {isMyTurn && (
            <span className="smallAndGray">
              {view.ledSuit !== null
                ? `Must follow ${view.ledSuit} if possible. Click a highlighted card.`
                : view.spadesBroken
                  ? "Lead any card. Click a card to play it."
                  : "Lead any card except spades (unless that's all you have). Click a card to play it."}
            </span>
          )}
          <br />
          <span className="smallAndGray" data-testid="spades-tricks-summary">
            Tricks this round — {team0name}: {view.tricksWon[0] + view.tricksWon[2]} (bid{" "}
            {formatBid(view.bids[0])}+{formatBid(view.bids[2])}) | {team1name}:{" "}
            {view.tricksWon[1] + view.tricksWon[3]} (bid {formatBid(view.bids[1])}+
            {formatBid(view.bids[3])})
          </span>
        </div>
      )}

      {/* FINISHED */}
      {view.phase === "finished" && (
        <span>
          Game over! Final score — {team0name}: {view.scores[0]} | {team1name}: {view.scores[1]}
        </span>
      )}
    </div>
  );

  return (
    <div className="cardGameShell" data-testid="spades-game">
      <CardTableGame
        playersInTurnOrder={orderedPlayers}
        currentUser={currentUser}
        currentTurnUsername={currentTurnUsername}
        winnerUsername={winnerUsername}
        dealerUsername={players[view.dealer]?.username}
        myHand={view.myHand}
        handCountsByUsername={handCountsByUsername}
        drawPileCount={0}
        discardTop={discardTop}
        discardBadge={discardBadge}
        validPlayableHandIndices={validPlayableHandIndices}
        onPlayHandIndex={view.phase === "playing" && isMyTurn ? onPlayHandIndex : undefined}
        canInteract={isMyTurn && view.phase !== "finished"}
        handSectionFooter={
          <>
            {scoreBoard}
            {bidsDisplay}
            {phaseControls}
          </>
        }
      />
    </div>
  );
}
