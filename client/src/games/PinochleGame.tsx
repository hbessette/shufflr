import "./PinochleGame.css";
import type { PinochleMove, PinochleView, PlayingCard, StandardCardSuit } from "@shufflr/shared";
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

const suitColors: Record<string, string> = {
  clubs: "var(--color-black, #000)",
  diamonds: "var(--color-red, #c00)",
  hearts: "var(--color-red, #c00)",
  spades: "var(--color-black, #000)",
};

const ALL_SUITS: StandardCardSuit[] = ["clubs", "diamonds", "hearts", "spades"];

function cardLabel(card: PlayingCard): string {
  return `${card.rank}${suitIcons[card.suit] ?? card.suit}`;
}

function suitLabel(suit: StandardCardSuit): string {
  return `${suitIcons[suit]} ${suit.charAt(0).toUpperCase() + suit.slice(1)}`;
}

/**
 * Returns valid hand indices under pinochle must-follow/must-head rules.
 * Mirrors the server-side logic for highlighting playable cards.
 */
function validPlayIndices(view: PinochleView): number[] {
  if (view.phase !== "playing" || !view.trumpSuit || view.ledSuit === null) {
    return view.myHand.map((_, i) => i);
  }
  const { ledSuit, trumpSuit: trump, currentTrick } = view;

  const pinochleRanks = ["9", "J", "Q", "K", "10", "A"];
  function strength(card: PlayingCard): number {
    const rv = pinochleRanks.indexOf(card.rank);
    if (card.suit === trump) return 100 + rv;
    if (card.suit === ledSuit) return rv;
    return -1;
  }

  let bestStr = -1;
  for (const c of currentTrick) {
    if (!c) continue;
    const s = strength(c);
    if (s > bestStr) bestStr = s;
  }

  const suitIdxs = view.myHand.reduce<number[]>((a, c, i) => {
    if (c.suit === ledSuit) a.push(i);
    return a;
  }, []);
  if (suitIdxs.length > 0) {
    const heading = suitIdxs.filter((i) => strength(view.myHand[i]) > bestStr);
    return heading.length > 0 ? heading : suitIdxs;
  }

  const trumpIdxs = view.myHand.reduce<number[]>((a, c, i) => {
    if (c.suit === trump) a.push(i);
    return a;
  }, []);
  if (trumpIdxs.length > 0) {
    const heading = trumpIdxs.filter((i) => strength(view.myHand[i]) > bestStr);
    return heading.length > 0 ? heading : trumpIdxs;
  }

  return view.myHand.map((_, i) => i);
}

export default function PinochleGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<PinochleView, PinochleMove>) {
  const [bidAmount, setBidAmount] = useState<number>(view.currentHighBid + 1);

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
  const team0name = `${players[0]?.display ?? "P1"} & ${players[2]?.display ?? "P3"}`;
  const team1name = `${players[1]?.display ?? "P2"} & ${players[3]?.display ?? "P4"}`;

  const winnerUsername = useMemo(() => {
    if (view.phase !== "finished") return undefined;
    const winTeam = view.scores[0] >= view.scores[1] ? 0 : 1;
    if (myTeam === winTeam) return players[userPlayerIndex]?.username;
    return players[winTeam === 0 ? 0 : 1]?.username;
  }, [view.phase, view.scores, myTeam, userPlayerIndex, players]);

  const handCountsByUsername = useMemo(
    () => Object.fromEntries(players.map((p, i) => [p.username, view.handCounts[i] ?? 0])),
    [players, view.handCounts],
  );

  const validPlayableHandIndices = useMemo(() => {
    if (!isMyTurn || view.phase !== "playing") return [];
    if (view.ledSuit === null) return view.myHand.map((_, i) => i); // leading
    return validPlayIndices(view);
  }, [isMyTurn, view]);

  // Keep bid amount in sync with the current high bid
  const minBid = view.currentHighBid + 1;
  if (bidAmount < minBid) setBidAmount(minBid);

  // ── Discard-area content ──────────────────────────────────────────────────
  const discardTop = useMemo(() => {
    if (view.phase === "playing") {
      return view.currentTrick[view.trickLeader] ?? undefined;
    }
    return undefined;
  }, [view]);

  const discardBadge = useMemo(() => {
    if (view.phase === "playing") {
      const played = view.currentTrick.filter((c) => c !== null).length;
      return played > 0 ? `${played}/4` : undefined;
    }
    return undefined;
  }, [view]);

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p className="pinochleSpectatorMsg">Join this game to play Pinochle.</p>
      </div>
    );
  }

  // ── Scoreboard ─────────────────────────────────────────────────────────────
  const teamMeld0 = (view.meldByPlayer[0] ?? 0) + (view.meldByPlayer[2] ?? 0);
  const teamMeld1 = (view.meldByPlayer[1] ?? 0) + (view.meldByPlayer[3] ?? 0);

  const scoreBoard = (
    <div className="pinochleScoreboard" data-testid="pinochle-scoreboard">
      {[0, 1].map((t) => (
        <div key={t} className={`pinochleScoreTeam${myTeam === t ? " myTeam" : ""}`}>
          <div className="pinochleScoreTeamName">{t === 0 ? team0name : team1name}</div>
          <div className="pinochleScoreValue">{view.scores[t]}</div>
          <div className="pinochleScoreDenom">/ 200</div>
          {view.trumpSuit && (
            <div className="pinochleScoreMeld">
              meld {t === 0 ? teamMeld0 : teamMeld1} · tricks {view.countersWon[t]}
            </div>
          )}
        </div>
      ))}
      {view.trumpSuit && (
        <div className="pinochleTrumpInfo" style={{ color: suitColors[view.trumpSuit] }}>
          <div className="pinochleTrumpIcon">{suitIcons[view.trumpSuit]}</div>
          <div>trump</div>
          {view.highBidder !== null && (
            <div className="pinochleTrumpBid">bid {view.currentHighBid}</div>
          )}
        </div>
      )}
    </div>
  );

  // ── Phase controls ──────────────────────────────────────────────────────────
  const trickCards = players
    .map((p, i) => {
      const c = view.currentTrick[i];
      return `${p.display ?? `P${i + 1}`}: ${c ? cardLabel(c) : "—"}`;
    })
    .join(" | ");

  const phaseControls = (
    <div className="suitPicker suitPickerBelowHand" data-testid="pinochle-controls">
      {/* BIDDING */}
      {view.phase === "bidding" && (
        <div>
          <span>
            Current bid:{" "}
            {view.highBidder !== null
              ? `${view.currentHighBid} by ${players[view.highBidder]?.display ?? `P${view.highBidder + 1}`}`
              : "none yet"}
          </span>
          {isMyTurn && (
            <div className="suitPickerRow pinochleBidRow">
              <input
                type="number"
                min={minBid}
                value={bidAmount}
                onChange={(e) => setBidAmount(Math.max(minBid, parseInt(e.target.value) || minBid))}
                className="pinochleBidInput"
                data-testid="bid-input"
              />
              <button
                type="button"
                className="primary narrow"
                onClick={() => makeMove({ type: "bid", amount: bidAmount })}
                data-testid="bid-button"
              >
                Bid {bidAmount}
              </button>
              {view.hasPassed.filter((b) => !b).length > 1 && (
                <button
                  type="button"
                  className="secondary narrow"
                  onClick={() => makeMove({ type: "pass" })}
                  data-testid="pass-button"
                >
                  Pass
                </button>
              )}
            </div>
          )}
          {!isMyTurn && (
            <span className="smallAndGray"> Waiting for {currentTurnUsername} to bid.</span>
          )}
        </div>
      )}

      {/* DECLARE TRUMP */}
      {view.phase === "declareTrump" && (
        <div>
          <span>
            {players[view.highBidder ?? 0]?.display ?? "Bidder"} won the bid at{" "}
            {view.currentHighBid}. Choose trump:
          </span>
          {isMyTurn && (
            <div className="suitPickerRow">
              {ALL_SUITS.map((suit) => (
                <button
                  key={suit}
                  type="button"
                  className="secondary narrow"
                  style={{ color: suitColors[suit] }}
                  onClick={() => makeMove({ type: "declareTrump", suit })}
                  data-testid={`declare-trump-${suit}`}
                >
                  {suitLabel(suit)}
                </button>
              ))}
            </div>
          )}
          {!isMyTurn && (
            <span className="smallAndGray">
              {" "}
              Waiting for {currentTurnUsername} to declare trump.
            </span>
          )}
        </div>
      )}

      {/* PLAYING */}
      {view.phase === "playing" && (
        <div>
          {/* Meld row */}
          {view.meldByPlayer.some((m) => m > 0) && (
            <div className="pinochleMeldRow">
              <span className="smallAndGray">
                Meld —{" "}
                {players
                  .map((p, i) => `${p.display ?? `P${i + 1}`}: ${view.meldByPlayer[i] ?? 0}`)
                  .join(" | ")}
              </span>
            </div>
          )}
          <span>
            Trick:{" "}
            {view.currentTrick.every((c) => c === null)
              ? `${players[view.trickLeader]?.display ?? `P${view.trickLeader + 1}`} leads`
              : trickCards}
          </span>
          <br />
          {isMyTurn && (
            <span className="smallAndGray">
              {view.ledSuit
                ? `Must follow ${suitLabel(view.ledSuit)} (and head if possible). Click a card.`
                : "Lead any card. Click a card to play it."}
            </span>
          )}
          <br />
          <span className="smallAndGray">
            Tricks won — {team0name}: {(view.tricksWon[0] ?? 0) + (view.tricksWon[2] ?? 0)} |{" "}
            {team1name}: {(view.tricksWon[1] ?? 0) + (view.tricksWon[3] ?? 0)}
          </span>
        </div>
      )}

      {/* FINISHED */}
      {view.phase === "finished" && (
        <span>
          Game over! — {team0name}: {view.scores[0]} | {team1name}: {view.scores[1]}
        </span>
      )}
    </div>
  );

  return (
    <div className="cardGameShell" data-testid="pinochle-game">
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
        onPlayHandIndex={
          view.phase === "playing" && isMyTurn
            ? (i) => makeMove({ type: "playCard", handIndex: i })
            : undefined
        }
        canInteract={isMyTurn && view.phase !== "finished"}
        handSectionFooter={
          <>
            {scoreBoard}
            {phaseControls}
          </>
        }
      />
    </div>
  );
}
