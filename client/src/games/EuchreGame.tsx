import type {
  CardSuit,
  EuchreMove,
  EuchreView,
  PlayingCard,
  StandardCardSuit,
} from "@shufflr/shared";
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

const suitNames: Record<string, string> = {
  clubs: "Clubs",
  diamonds: "Diamonds",
  hearts: "Hearts",
  spades: "Spades",
};

const ALL_SUITS: StandardCardSuit[] = ["clubs", "diamonds", "hearts", "spades"];

function suitLabel(suit: CardSuit): string {
  return `${suitIcons[suit] ?? suit} ${suitNames[suit] ?? suit}`;
}

function cardLabel(card: PlayingCard): string {
  return `${card.rank}${suitIcons[card.suit] ?? card.suit}`;
}

/** Left bower suit (same color as trump). */
function leftBowerSuit(trump: CardSuit): CardSuit {
  if (trump === "hearts") return "diamonds";
  if (trump === "diamonds") return "hearts";
  if (trump === "spades") return "clubs";
  return "spades";
}

function effectiveSuit(card: PlayingCard, trump: CardSuit): CardSuit {
  if (card.rank === "J" && card.suit === leftBowerSuit(trump)) return trump;
  return card.suit;
}

/**
 * Compute which hand indices the current player may legally play.
 * If they can follow suit, only those indices; otherwise all.
 */
function validPlayIndices(view: EuchreView): number[] {
  if (view.phase !== "playing") return [];
  if (!view.trumpSuit) return view.myHand.map((_, i) => i);
  if (view.ledSuit === null) return view.myHand.map((_, i) => i); // leading — anything goes

  const ledSuit = view.ledSuit;
  const trump = view.trumpSuit;
  const followIndices = view.myHand
    .map((c, i) => (effectiveSuit(c, trump) === ledSuit ? i : -1))
    .filter((i) => i >= 0);
  return followIndices.length > 0 ? followIndices : view.myHand.map((_, i) => i);
}

export default function EuchreGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<EuchreView, EuchreMove>) {
  // Selected card index for the discard phase
  const [discardSelection, setDiscardSelection] = useState<number | null>(null);

  const orderedPlayers = useMemo(
    () => playersForTable(players, userPlayerIndex),
    [players, userPlayerIndex],
  );
  const currentUser = players[userPlayerIndex];
  const currentTurnUsername =
    userPlayerIndex >= 0 ? (players[view.currentPlayer]?.username ?? "") : "";

  const isMyTurn =
    userPlayerIndex >= 0 && view.currentPlayer === userPlayerIndex && view.phase !== "finished";

  const handCountsByUsername = useMemo(
    () => Object.fromEntries(players.map((p, i) => [p.username, view.handCounts[i] ?? 0])),
    [players, view.handCounts],
  );

  const myTeam = userPlayerIndex >= 0 ? (userPlayerIndex % 2 === 0 ? 0 : 1) : -1;

  // Winner display: if my team won show current user, else show first player of winning team
  const winnerUsername = useMemo(() => {
    if (view.phase !== "finished") return undefined;
    const winTeam = view.scores[0] >= view.scores[1] ? 0 : 1;
    if (myTeam === winTeam) return players[userPlayerIndex]?.username;
    const winnerIdx = winTeam === 0 ? 0 : 1;
    return players[winnerIdx]?.username;
  }, [view.phase, view.scores, myTeam, userPlayerIndex, players]);

  const validPlayableHandIndices = useMemo(() => {
    if (!isMyTurn) return [];
    if (view.phase === "discarding") return view.myHand.map((_, i) => i);
    return validPlayIndices(view);
  }, [isMyTurn, view]);

  // Discard selection scope — reset when phase/player changes
  const discardScope = `${view.phase}|${view.currentPlayer}|${view.myHand.length}`;
  const [prevDiscardScope, setPrevDiscardScope] = useState(discardScope);
  if (discardScope !== prevDiscardScope) {
    setPrevDiscardScope(discardScope);
    setDiscardSelection(null);
  }

  // During playing phase, clicking a valid card immediately plays it
  function onPlayHandIndex(handIndex: number) {
    if (view.phase === "playing" && isMyTurn) {
      makeMove({ type: "playCard", handIndex });
    }
  }

  // ── Discard pile content ─────────────────────────────────────────────────
  const discardTop = useMemo(() => {
    if (view.phase === "bidding1" && view.upCard) return view.upCard;
    if (view.phase === "playing") {
      const ledCard = view.currentTrick[view.trickLeader];
      return ledCard ?? undefined;
    }
    return undefined;
  }, [view]);

  const discardBadge = useMemo(() => {
    if (view.phase === "bidding1") return "Up";
    if (view.phase === "playing") {
      const played = view.currentTrick.filter((c) => c !== null).length;
      return played > 0 ? `${played}/4` : undefined;
    }
    return undefined;
  }, [view]);

  // Discard phase: clicking selects/deselects a card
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
    if (view.phase !== "discarding" || !isMyTurn) return {};
    const selected = discardSelection === handIndex;
    return {
      className: `${defaultClassName} ${selected ? "handCardSelected" : ""}`.trim(),
      title: selected ? "Deselect card" : "Select card to discard",
      disabled: false,
      onClick: () => setDiscardSelection(selected ? null : handIndex),
    };
  }

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p style={{ textAlign: "center", color: "var(--color-subtle)", margin: "2rem 0" }}>
          Join this game to play Euchre.
        </p>
      </div>
    );
  }

  // ── Derived display values ────────────────────────────────────────────────

  const team0name = `${players[0]?.display ?? "P1"} & ${players[2]?.display ?? "P3"}`;
  const team1name = `${players[1]?.display ?? "P2"} & ${players[3]?.display ?? "P4"}`;

  const callerLabel =
    view.callerTeam !== null ? `${view.callerTeam === 0 ? team0name : team1name} called trump` : "";

  const trickCards = players.map((p, i) => {
    const card = view.currentTrick[i];
    return `${p.display ?? `P${i + 1}`}: ${card ? cardLabel(card) : "—"}`;
  });

  // ── Score board (rendered below hand) ────────────────────────────────────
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
      data-testid="euchre-scoreboard"
    >
      <div
        style={{
          textAlign: "center",
          fontWeight: myTeam === 0 ? 800 : 400,
          color: myTeam === 0 ? "var(--color-primary)" : "var(--color-text)",
        }}
      >
        <div style={{ fontSize: "0.7rem", color: "var(--color-subtle)", marginBottom: "0.1rem" }}>
          {team0name}
        </div>
        <div style={{ fontSize: "1.5rem", lineHeight: 1 }}>{view.scores[0]}</div>
        <div style={{ fontSize: "0.65rem", color: "var(--color-subtle)" }}>/ 10</div>
      </div>
      <div style={{ color: "var(--color-subtle)", fontSize: "0.9rem" }}>vs</div>
      <div
        style={{
          textAlign: "center",
          fontWeight: myTeam === 1 ? 800 : 400,
          color: myTeam === 1 ? "var(--color-primary)" : "var(--color-text)",
        }}
      >
        <div style={{ fontSize: "0.7rem", color: "var(--color-subtle)", marginBottom: "0.1rem" }}>
          {team1name}
        </div>
        <div style={{ fontSize: "1.5rem", lineHeight: 1 }}>{view.scores[1]}</div>
        <div style={{ fontSize: "0.65rem", color: "var(--color-subtle)" }}>/ 10</div>
      </div>
      {view.trumpSuit && (
        <div
          style={{
            borderLeft: "1px solid var(--color-border)",
            paddingLeft: "1rem",
            fontSize: "0.75rem",
            color: "var(--color-subtle)",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "1.1rem" }}>{suitIcons[view.trumpSuit]}</div>
          <div>trump</div>
          {callerLabel && (
            <div style={{ fontSize: "0.65rem", marginTop: "0.1rem" }}>{callerLabel}</div>
          )}
        </div>
      )}
    </div>
  );

  // ── Phase controls ────────────────────────────────────────────────────────
  const isDealer = userPlayerIndex === view.dealer;

  const phaseControls = (
    <div className="suitPicker suitPickerBelowHand" data-testid="euchre-controls">
      {/* BIDDING ROUND 1 */}
      {view.phase === "bidding1" && (
        <div>
          <span>
            Up card: {view.upCard ? cardLabel(view.upCard) : "—"} — order up to make{" "}
            {view.upCard ? suitLabel(view.upCard.suit) : "?"} trump?
          </span>
          {isMyTurn && (
            <div className="suitPickerRow">
              <button
                type="button"
                className="primary narrow"
                onClick={() => makeMove({ type: "orderUp" })}
                data-testid="order-up"
              >
                Order Up
              </button>
              <button
                type="button"
                className="secondary narrow"
                onClick={() => makeMove({ type: "pass" })}
                data-testid="pass"
              >
                Pass
              </button>
            </div>
          )}
        </div>
      )}

      {/* DISCARDING */}
      {view.phase === "discarding" && isMyTurn && (
        <div>
          <span>
            Pick up {view.upCard ? cardLabel(view.upCard) : "the up card"} and discard one.
          </span>
          <div className="suitPickerRow">
            <button
              type="button"
              className="primary narrow"
              disabled={discardSelection === null}
              onClick={() => {
                if (discardSelection !== null) {
                  makeMove({ type: "discard", handIndex: discardSelection });
                  setDiscardSelection(null);
                }
              }}
              data-testid="discard-selected"
            >
              Discard selected
            </button>
            {discardSelection !== null && (
              <button
                type="button"
                className="secondary narrow"
                onClick={() => setDiscardSelection(null)}
                data-testid="clear-discard"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
      {view.phase === "discarding" && !isMyTurn && <span>Dealer is discarding a card.</span>}

      {/* BIDDING ROUND 2 */}
      {view.phase === "bidding2" && (
        <div>
          <span>
            Round 2 — call a suit as trump (not{" "}
            {view.upCard ? suitLabel(view.upCard.suit) : "the turned suit"}
            {isMyTurn && isDealer && !view.options.noStickTheDealer ? " — you must call" : ""}):
          </span>
          {isMyTurn && (
            <div className="suitPickerRow">
              {ALL_SUITS.filter((s) => s !== view.upCard?.suit).map((suit) => (
                <button
                  type="button"
                  key={suit}
                  className="secondary narrow"
                  onClick={() => makeMove({ type: "callSuit", suit })}
                  data-testid={`call-suit-${suit}`}
                >
                  {suitLabel(suit)}
                </button>
              ))}
              {/* Dealer cannot pass in round 2 unless noStickTheDealer is enabled */}
              {(!isDealer || view.options.noStickTheDealer) && (
                <button
                  type="button"
                  className="secondary narrow"
                  onClick={() => makeMove({ type: "pass" })}
                  data-testid="pass"
                >
                  Pass
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* PLAYING */}
      {view.phase === "playing" && (
        <div>
          <span>
            Current Trick:{" "}
            {view.currentTrick.every((c) => c === null)
              ? `${players[view.trickLeader]?.display ?? `P${view.trickLeader + 1}`} leads`
              : trickCards.join(" | ")}
          </span>
          <br></br>
          {isMyTurn && (
            <span className="smallAndGray">
              {view.ledSuit
                ? `Must follow ${suitLabel(view.ledSuit)} if possible. Click a highlighted card.`
                : "Lead any card. Click a card to play it."}
            </span>
          )}
          <br></br>
          <span className="smallAndGray">
            Tricks — {team0name}: {view.tricksWon[0]} | {team1name}: {view.tricksWon[1]}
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
    <div className="cardGameShell" data-testid="euchre-game">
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
            {phaseControls}
          </>
        }
        getHandCardUi={view.phase === "discarding" ? getHandCardUi : undefined}
      />
    </div>
  );
}
