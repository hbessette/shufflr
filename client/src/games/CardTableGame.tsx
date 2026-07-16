import type { PlayingCard, SafeUserInfo } from "@shufflr/shared";
import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import OpponentHandStack from "./OpponentHandStack.tsx";
import "./CardTableGame.css";

export interface CardTableGameProps {
  playersInTurnOrder: SafeUserInfo[];
  currentUser: SafeUserInfo;
  currentTurnUsername: string;
  winnerUsername?: string;
  /** Username of the current dealer — shows a "Dealer" badge on their seat. */
  dealerUsername?: string;
  /** Content rendered in the center of the felt (e.g. trump suit display). */
  tableCenterContent?: ReactNode;
  myHand: PlayingCard[];
  handCountsByUsername: Record<string, number>;
  drawPileCount: number;
  discardTop?: PlayingCard;
  /** Optional badge shown in the bottom-right of the discard pile (e.g. "×2" for a pair trick). */
  discardBadge?: string;
  /** Hand indices in `myHand` that are legal plays (0-based). */
  validPlayableHandIndices: number[];
  onDrawCard?: () => void;
  onPlayHandIndex?: (handIndex: number) => void;
  /** When false, hand and deck do not accept input (e.g. not your turn). */
  canInteract?: boolean;
  /** Rendered inside the hand panel below your cards (e.g. Crazy Eights suit picker). */
  handSectionFooter?: ReactNode;
  /** Custom message when the hand is empty (defaults to generic text). */
  emptyHandMessage?: string;
  /** Optional per-card UI override hook (used by President multi-select). */
  getHandCardUi?: (args: {
    card: PlayingCard;
    handIndex: number;
    defaultDisabled: boolean;
    defaultTitle: string;
    defaultClassName: string;
  }) => Partial<{
    disabled: boolean;
    title: string;
    className: string;
    onClick: () => void;
  }>;
}

function capName(display: string): string {
  return display.length > 15 ? `${display.slice(0, 15)}...` : display;
}

function cardSuitIcon(card: PlayingCard): string {
  return {
    clubs: "♣",
    diamonds: "♦",
    hearts: "♥",
    spades: "♠",
    joker: "🃏",
  }[card.suit];
}

function suitColorClass(card: PlayingCard): string {
  return card.suit === "hearts" || card.suit === "diamonds" ? "redSuit" : "blackSuit";
}

function defaultHandCardTitle(
  mayPlay: boolean,
  isValid: boolean,
  hasAnyLegalPlay: boolean,
): string {
  if (!mayPlay) {
    return "Not your turn";
  }
  if (isValid) {
    return "Play this card";
  }
  if (hasAnyLegalPlay) {
    return "Not a legal play right now";
  }
  return "Draw or wait — no card play available";
}

export default function CardTableGame({
  playersInTurnOrder,
  currentUser,
  currentTurnUsername,
  winnerUsername,
  dealerUsername,
  myHand,
  handCountsByUsername,
  drawPileCount,
  discardTop,
  discardBadge,
  validPlayableHandIndices,
  onDrawCard,
  onPlayHandIndex,
  canInteract = true,
  emptyHandMessage,
  handSectionFooter,
  getHandCardUi,
}: CardTableGameProps) {
  const meIndex = playersInTurnOrder.findIndex((p) => p.username === currentUser.username);
  const step = 360 / Math.max(playersInTurnOrder.length, 1);
  const startDeg = 90 - step * meIndex;
  const validSet = new Set(validPlayableHandIndices);
  const hasPlayableCard = canInteract && myHand.some((_, handIndex) => validSet.has(handIndex));
  const drawPileHighlighted = Boolean(canInteract && onDrawCard);
  const drawPileTitle =
    !onDrawCard || !canInteract
      ? "Cannot draw right now"
      : hasPlayableCard
        ? "Draw a card (optional)"
        : "Draw a card";
  const winnerText =
    winnerUsername === undefined || winnerUsername === null
      ? null
      : winnerUsername === currentUser.username
        ? "You won!"
        : `${playersInTurnOrder.find((p) => p.username === winnerUsername)?.display ?? "A player"} won!`;

  const currentTurnDisplay =
    currentTurnUsername === currentUser.username
      ? "you"
      : (playersInTurnOrder.find((p) => p.username === currentTurnUsername)?.display ?? "unknown");

  const deckCount = Math.max(0, drawPileCount);
  const nPlayers = playersInTurnOrder.length;
  /* Slightly wider orbit for 3 players so side seats do not overlap the felt */
  const orbitX = nPlayers === 3 ? 46 : 43;
  const orbitY = nPlayers === 3 ? 42 : 40;

  return (
    <div className="cardTableRoot">
      {winnerText && (
        <div className="winnerBanner" data-testid="winner-banner">
          🏆 {winnerText}
        </div>
      )}

      <div className="tableStatus" data-testid="table-status">
        <span className="tableStatusLabel">Current turn</span>
        <span className="tableStatusName">{currentTurnDisplay}</span>
      </div>

      <div className="cardTableBoard" data-testid="card-table-board" data-player-count={nPlayers}>
        <div className="ovalTable" aria-hidden>
          <div className="ovalTableFelt">
            <div className="tableFeltContent"></div>
          </div>
        </div>
        <div className="pileRow">
          <div className="pileBlock">
            <div className="pileTitleOutside">Deck</div>
            <button
              type="button"
              className={`cardPile cardFace ${drawPileHighlighted ? "pileValid" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                if (canInteract && onDrawCard) onDrawCard();
              }}
              disabled={!canInteract || !onDrawCard}
              data-testid="draw-pile"
              title={drawPileTitle}
            >
              <div className="pileCenter">🂠</div>
              <div className="pileCorner" data-testid="draw-pile-count" aria-live="polite">
                x{deckCount}
              </div>
            </button>
          </div>

          <div className="pileBlock">
            <div className="pileTitleOutside">Discard</div>
            <div className="cardPile discardPile cardFace" data-testid="discard-pile">
              {discardTop ? (
                <>
                  <div className={`pileCenter ${suitColorClass(discardTop)}`}>
                    {cardSuitIcon(discardTop)}
                  </div>
                  <div className={`pileCorner pileCornerTop ${suitColorClass(discardTop)}`}>
                    {discardTop.rank}
                  </div>
                  <div className={`pileCorner pileCornerBottom ${suitColorClass(discardTop)}`}>
                    {discardTop.rank}
                  </div>
                  {discardBadge && (
                    <div className="pileBadge" data-testid="discard-badge">
                      {discardBadge}
                    </div>
                  )}
                </>
              ) : (
                <div className="pileCenter">—</div>
              )}
            </div>
          </div>
        </div>

        {playersInTurnOrder.map((player, idx) => {
          const angleDeg = startDeg + idx * step;
          const rad = (angleDeg * Math.PI) / 180;
          /* Orbit outside the felt oval (see .ovalTable size) */
          const x = 50 + orbitX * Math.cos(rad);
          const y = 50 + orbitY * Math.sin(rad);
          const isMe = player.username === currentUser.username;
          const isTurn = player.username === currentTurnUsername;
          const horizontalPos = Math.cos(rad);
          const verticalPos = Math.sin(rad);
          const seatSideClass =
            verticalPos > 0.75
              ? "seatBottom"
              : verticalPos < -0.75
                ? "seatTop"
                : horizontalPos < 0
                  ? "seatLeft"
                  : "seatRight";
          return (
            <div
              key={player.username}
              className={`seat ${seatSideClass} ${isTurn ? "seatTurn" : ""}`}
              style={{ left: `${x}%`, top: `${y}%` }}
              data-testid={`seat-${player.username}`}
            >
              <div className={`seatName seatNameOutside seatNameColor${idx % 8}`}>
                <NavLink to={`/profile/${player.username}`}>{capName(player.display)}</NavLink>
              </div>
              {dealerUsername === player.username && (
                <span className="seatDealerRibbon">Dealer</span>
              )}
              {isTurn && (
                <span className="seatTurnRibbon" data-testid={`seat-turn-${player.username}`}>
                  Turn
                </span>
              )}
              {!isMe && (
                <div className="seatOpponentHand">
                  <OpponentHandStack
                    count={handCountsByUsername[player.username] ?? 0}
                    seatColorIndex={idx}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="myHandSection">
        <div className="myHandHeader">
          <h3 className="myHandTitle">Your hand</h3>
          {canInteract && validSet.size > 0 && (
            <span className="myHandHint">Highlighted cards are legal plays</span>
          )}
        </div>
        <div className="myHandRow">
          {myHand.length === 0 && (
            <p className="myHandEmpty" data-testid="my-hand-empty">
              {emptyHandMessage ?? "No cards in hand."}
            </p>
          )}
          {myHand.map((card, handIndex) => {
            const mayPlay = Boolean(canInteract && onPlayHandIndex);
            const isValid = mayPlay && validSet.has(handIndex);
            const defaultDisabled = !mayPlay || !validSet.has(handIndex);
            const defaultClassName = `handCard ${isValid ? "validCard" : ""} ${defaultDisabled ? "handCardMuted" : ""}`;
            const defaultTitle = defaultHandCardTitle(mayPlay, isValid, validSet.size > 0);
            const custom = getHandCardUi?.({
              card,
              handIndex,
              defaultDisabled,
              defaultTitle,
              defaultClassName,
            });
            const disabled = custom?.disabled ?? defaultDisabled;
            const className = custom?.className ?? defaultClassName;
            const title = custom?.title ?? defaultTitle;
            const onClick = custom?.onClick ?? (() => !disabled && onPlayHandIndex?.(handIndex));
            return (
              <button
                type="button"
                key={`hand-${handIndex}`}
                className={className}
                onClick={onClick}
                disabled={disabled}
                data-testid={`hand-card-${handIndex}`}
                title={title}
              >
                <div className={`handSuit ${suitColorClass(card)}`}>{cardSuitIcon(card)}</div>
                <div className={`handRank handRankTop ${suitColorClass(card)}`}>{card.rank}</div>
                <div className={`handRank handRankBottom ${suitColorClass(card)}`}>{card.rank}</div>
              </button>
            );
          })}
        </div>
        {handSectionFooter}
      </div>
    </div>
  );
}
