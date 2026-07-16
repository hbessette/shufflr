import type { CardRank, PresidentMove, PresidentRole, PresidentView } from "@shufflr/shared";
import { useMemo, useState } from "react";
import type { GameProps } from "../util/types.ts";
import CardTableGame from "./CardTableGame.tsx";
import { playersForTable } from "./cardGameUi.ts";

const PRESIDENT_RANKS: CardRank[] = [
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
  "A",
  "2",
];
const REQUESTABLE_RANKS: CardRank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

function rankValue(rank: CardRank): number {
  return PRESIDENT_RANKS.indexOf(rank);
}

function roleLabel(role: PresidentRole): string {
  if (role === "vicePresident") return "Vice President";
  if (role === "viceToilet") return "Vice Toilet";
  if (role === "middler") return "Middler";
  if (role === "president") return "President";
  return "Toilet";
}

function isSameRank(cards: PresidentView["myHand"]): boolean {
  if (cards.length === 0) return false;
  const rank = cards[0]?.rank;
  return Boolean(rank && rank !== "JOKER" && cards.every((c) => c.rank === rank));
}

function presidentPlayableHandIndices(view: PresidentView): number[] {
  if (view.phase !== "playing") return [];
  const hand = view.myHand;
  if (view.mustLeadThreeOfClubs) {
    return hand
      .map((c, i) => (c.rank === "3" && c.suit === "clubs" ? i : -1))
      .filter((i) => i >= 0);
  }
  if (view.trickSize === null) {
    return hand.map((c, i) => (c.rank !== "JOKER" ? i : -1)).filter((i) => i >= 0);
  }

  const needed = view.trickSize;
  const ranks = new Map<CardRank, number>();
  for (const card of hand) {
    if (card.rank === "JOKER") continue;
    ranks.set(card.rank, (ranks.get(card.rank) ?? 0) + 1);
  }
  const allowedRanks = new Set<CardRank>();
  for (const [rank, count] of ranks) {
    if (rank === "2") {
      // 2s are bombs — always valid regardless of count or current rank
      allowedRanks.add(rank);
    } else if (count > needed) {
      // More cards than the current trick size — always beats it regardless of rank
      allowedRanks.add(rank);
    } else if (count === needed) {
      // Same count — rank must be strictly higher
      if (view.trickTopRank === null || rankValue(rank) > rankValue(view.trickTopRank)) {
        allowedRanks.add(rank);
      }
    }
    // count < needed (and not a 2): cannot form any winning set with this rank
  }
  return hand.map((c, i) => (allowedRanks.has(c.rank) ? i : -1)).filter((i) => i >= 0);
}

export default function PresidentGame({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<PresidentView, PresidentMove>) {
  const [selectionState, setSelectionState] = useState<{ scope: string; indices: number[] }>({
    scope: "",
    indices: [],
  });

  const orderedPlayers = useMemo(
    () => playersForTable(players, userPlayerIndex),
    [players, userPlayerIndex],
  );
  const currentUser = players[userPlayerIndex];

  const currentTurnUsername =
    userPlayerIndex >= 0 ? (players[view.currentPlayer]?.username ?? "") : "";

  const finalPresidentIdx =
    view.phase === "finished" && view.roles ? view.roles.findIndex((r) => r === "president") : -1;
  const winnerUsername = finalPresidentIdx >= 0 ? players[finalPresidentIdx]?.username : undefined;

  const handCountsByUsername = useMemo(
    () => Object.fromEntries(players.map((p, i) => [p.username, view.handCounts[i] ?? 0])),
    [players, view.handCounts],
  );

  const isMyTurn =
    userPlayerIndex >= 0 && view.currentPlayer === userPlayerIndex && view.phase !== "finished";
  const selectionScope = `${view.phase}|${view.tradeStep ?? "none"}|${view.currentPlayer}|${view.myHand.length}`;
  const selectedIndices = selectionState.scope === selectionScope ? selectionState.indices : [];
  const selectedCards = selectedIndices
    .map((i) => view.myHand[i])
    .filter((c): c is PresidentView["myHand"][number] => c !== undefined);

  const canSelectCards =
    isMyTurn &&
    (view.phase === "playing" ||
      view.tradeStep === "presidentReturning" ||
      view.tradeStep === "vpReturning");
  const validPlayableHandIndices = useMemo(() => {
    if (!isMyTurn) return [];
    if (view.phase === "trading" && view.tradeStep?.endsWith("Returning")) {
      return view.myHand.map((_, i) => i);
    }
    return presidentPlayableHandIndices(view);
  }, [isMyTurn, view]);

  function toggleSelected(handIndex: number) {
    if (!canSelectCards) return;
    setSelectionState((prev) => {
      const base = prev.scope === selectionScope ? prev.indices : [];
      const next = base.includes(handIndex)
        ? base.filter((i) => i !== handIndex)
        : [...base, handIndex].sort((a, b) => a - b);
      return { scope: selectionScope, indices: next };
    });
  }

  const selectionPlayable = useMemo(() => {
    if (view.phase !== "playing") return false;
    if (!isMyTurn) return false;
    if (selectedCards.length === 0 || !isSameRank(selectedCards)) return false;
    if (view.trickTopRank !== null) {
      const rank = selectedCards[0]?.rank;
      if (!rank) return false;
      // 2s are bombs — always beat any trick regardless of count or rank
      if (rank !== "2") {
        const currentCount = view.trickSize ?? 1;
        if (selectedCards.length < currentCount) return false; // lower count never wins
        if (selectedCards.length === currentCount) {
          // Same count: rank must be strictly higher
          if (rankValue(rank) <= rankValue(view.trickTopRank)) return false;
        }
        // Higher count always wins — no rank check needed
      }
    }
    return true;
  }, [view.phase, isMyTurn, selectedCards, view.trickSize, view.trickTopRank]);

  if (userPlayerIndex < 0) {
    return (
      <div className="cardGameShell">
        <p style={{ textAlign: "center", color: "var(--color-subtle)", margin: "2rem 0" }}>
          Join this game to play President.
        </p>
      </div>
    );
  }

  const rolesSummary =
    view.roles === null
      ? "Round 1: no roles yet (holder of 3 of clubs starts)."
      : view.roles
          .map((role, idx) => `${players[idx]?.display ?? `P${idx + 1}`}: ${roleLabel(role)}`)
          .join(" | ");

  const playerFinished = view.phase === "playing" && view.finishOrder.includes(userPlayerIndex);

  function tradeStepLabel(): string {
    const currentName = players[view.currentPlayer]?.display ?? "Someone";
    const isMe = view.currentPlayer === userPlayerIndex;
    switch (view.tradeStep) {
      case "presidentRequesting": {
        const toiletName = view.roles
          ? (players[view.roles.indexOf("toilet")]?.display ?? "Toilet")
          : "Toilet";
        return isMe
          ? `You're the President — pick a card rank to request from ${toiletName}`
          : `${currentName} (President) is requesting a card from ${toiletName}`;
      }
      case "presidentReturning":
        return isMe
          ? "Select a card from your hand to give back to the Toilet"
          : `${currentName} is choosing a card to return`;
      case "vpRequesting": {
        const vtName = view.roles
          ? (players[view.roles.indexOf("viceToilet")]?.display ?? "Vice Toilet")
          : "Vice Toilet";
        return isMe
          ? `You're the Vice President — pick a card rank to request from ${vtName}`
          : `${currentName} (VP) is requesting a card from ${vtName}`;
      }
      case "vpReturning":
        return isMe
          ? "Select a card from your hand to give back to the Vice Toilet"
          : `${currentName} is choosing a card to return`;
      default:
        return "Trading in progress...";
    }
  }

  const playStatus =
    view.phase === "finished"
      ? `Game over! Winner: ${winnerUsername ? (players.find((p) => p.username === winnerUsername)?.display ?? "President") : "President"}`
      : view.phase === "trading"
        ? tradeStepLabel()
        : playerFinished
          ? "You finished! Waiting for the round to end..."
          : view.mustLeadThreeOfClubs
            ? "Opening play: must play the 3 of clubs"
            : view.trickTopRank === null
              ? "Lead any card(s) to start a new trick"
              : `Play ${view.trickSize ?? 1} card(s) higher than ${view.trickTopRank}, or pass`;

  const actionFooter = (
    <div className="suitPicker suitPickerBelowHand" data-testid="president-controls">
      <span>
        Round {view.round + 1} / {view.totalRounds} — {playStatus}
      </span>
      <span className="smallAndGray">{rolesSummary}</span>

      {view.phase === "trading" && isMyTurn && view.tradeStep?.endsWith("Requesting") && (
        <div className="suitPickerRow">
          {REQUESTABLE_RANKS.map((rank) => (
            <button
              type="button"
              key={`request-${rank}`}
              className="secondary narrow"
              onClick={() => makeMove({ type: "requestCard", rank })}
              data-testid={`request-rank-${rank}`}
            >
              Ask {rank}
            </button>
          ))}
        </div>
      )}

      {view.phase === "trading" && isMyTurn && view.tradeStep?.endsWith("Returning") && (
        <div className="suitPickerRow">
          <button
            type="button"
            className="primary narrow"
            disabled={selectedIndices.length !== 1}
            onClick={() => makeMove({ type: "returnCard", handIndex: selectedIndices[0] ?? -1 })}
            data-testid="return-selected"
          >
            Return selected
          </button>
          <button
            type="button"
            className="secondary narrow"
            onClick={() => setSelectionState({ scope: selectionScope, indices: [] })}
            data-testid="clear-selected"
          >
            Clear selection
          </button>
        </div>
      )}

      {view.phase === "playing" && isMyTurn && (
        <div className="suitPickerRow">
          <button
            type="button"
            className="primary narrow"
            disabled={!selectionPlayable}
            onClick={() => makeMove({ type: "playCards", handIndices: selectedIndices })}
            data-testid="play-selected"
          >
            Play selected
          </button>
          <button
            type="button"
            className="secondary narrow"
            disabled={view.trickTopRank === null}
            onClick={() => makeMove({ type: "pass" })}
            data-testid="pass-turn"
          >
            Pass
          </button>
          <button
            type="button"
            className="secondary narrow"
            onClick={() => setSelectionState({ scope: selectionScope, indices: [] })}
            data-testid="clear-selected"
          >
            Clear selection
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="cardGameShell" data-testid="president-game">
      <CardTableGame
        playersInTurnOrder={orderedPlayers}
        currentUser={currentUser}
        currentTurnUsername={currentTurnUsername}
        winnerUsername={winnerUsername}
        myHand={view.myHand}
        handCountsByUsername={handCountsByUsername}
        drawPileCount={0}
        emptyHandMessage={
          playerFinished
            ? "You're out! Waiting for the round to end..."
            : view.phase === "finished"
              ? "Game over!"
              : undefined
        }
        discardTop={
          view.trickTopRank !== null ? { suit: "clubs", rank: view.trickTopRank } : undefined
        }
        discardBadge={
          view.trickSize !== null && view.trickSize > 1 ? `×${view.trickSize}` : undefined
        }
        validPlayableHandIndices={validPlayableHandIndices}
        onPlayHandIndex={canSelectCards ? () => {} : undefined}
        canInteract={canSelectCards}
        handSectionFooter={actionFooter}
        getHandCardUi={({ handIndex, defaultClassName }) => {
          const selected = selectedIndices.includes(handIndex);
          return {
            disabled: !canSelectCards,
            className: `${defaultClassName} ${selected ? "handCardSelected" : ""}`.trim(),
            title: !canSelectCards
              ? "Not selectable right now"
              : selected
                ? "Unselect card"
                : "Select card",
            onClick: () => toggleSelected(handIndex),
          };
        }}
      />
    </div>
  );
}
