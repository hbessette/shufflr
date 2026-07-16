import type { PlayingCard } from "@shufflr/shared";
import { STANDARD_SUITS, STANDARD_RANKS } from "@shufflr/shared";

export function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const tmp = shuffled[index];
    shuffled[index] = shuffled[swapIndex];
    shuffled[swapIndex] = tmp;
  }
  return shuffled;
}

/** Build and shuffle a standard 52-card deck. */
export function buildDeck(): PlayingCard[] {
  const cards: PlayingCard[] = [];
  for (const suit of STANDARD_SUITS) {
    for (const rank of STANDARD_RANKS) {
      cards.push({ suit, rank });
    }
  }
  return shuffle(cards);
}

/** Draw the top card from the pile. Returns null if the pile is empty. */
export function drawTopCard(
  drawPile: PlayingCard[],
): { card: PlayingCard; nextDrawPile: PlayingCard[] } | null {
  const card = drawPile[drawPile.length - 1];
  if (!card) return null;
  return { card, nextDrawPile: drawPile.slice(0, -1) };
}

/** Remove a card from a hand by index. Returns null if the index is out of range. */
export function removeCardByHandIndex(
  hand: PlayingCard[],
  handIndex: number,
): { card: PlayingCard; nextHand: PlayingCard[] } | null {
  if (handIndex < 0 || handIndex >= hand.length) return null;
  const card = hand[handIndex];
  return {
    card,
    nextHand: [...hand.slice(0, handIndex), ...hand.slice(handIndex + 1)],
  };
}

/**
 * Draw exactly n cards, reshuffling the discard pile (keeping the top card) into the draw
 * pile whenever it runs out. Stops early only if both piles are truly exhausted.
 */
export function drawN(
  n: number,
  hand: PlayingCard[],
  drawPile: PlayingCard[],
  discardPile: PlayingCard[],
): { hand: PlayingCard[]; drawPile: PlayingCard[]; discardPile: PlayingCard[] } {
  let currentHand = hand;
  let currentDrawPile = drawPile;
  let currentDiscardPile = discardPile;

  for (let i = 0; i < n; i++) {
    if (currentDrawPile.length === 0) {
      if (currentDiscardPile.length <= 1) break; // truly exhausted
      const top = currentDiscardPile[currentDiscardPile.length - 1];
      currentDrawPile = shuffle(currentDiscardPile.slice(0, -1));
      currentDiscardPile = [top];
    }
    const drawn = drawTopCard(currentDrawPile);
    if (!drawn) break;
    currentHand = [...currentHand, drawn.card];
    currentDrawPile = drawn.nextDrawPile;
  }

  return { hand: currentHand, drawPile: currentDrawPile, discardPile: currentDiscardPile };
}

/** Remove multiple cards from a hand by indices. Returns null if any index is invalid or duplicate. */
export function removeCardsByIndices(
  hand: PlayingCard[],
  indices: number[],
): { cards: PlayingCard[]; nextHand: PlayingCard[] } | null {
  const indexSet = new Set(indices);
  if (indexSet.size !== indices.length) return null; // duplicates
  for (const idx of indices) {
    if (idx < 0 || idx >= hand.length) return null;
  }
  const cards = indices.map((idx) => hand[idx]);
  const nextHand = hand.filter((_, i) => !indexSet.has(i));
  return { cards, nextHand };
}

/**
 * Pop cards from the top of the pile until a non-special card is found, then shuffle
 * the skipped cards back into the remaining pile. Used during game setup to ensure the
 * first discard is a plain card.
 */
export function flipStartCard(
  pile: PlayingCard[],
  isSpecial: (card: PlayingCard) => boolean,
): { topCard: PlayingCard; drawPile: PlayingCard[] } {
  const skipped: PlayingCard[] = [];
  let remaining = pile;
  let topCard = remaining[remaining.length - 1];

  while (isSpecial(topCard) && remaining.length > 1) {
    skipped.push(topCard);
    remaining = remaining.slice(0, -1);
    topCard = remaining[remaining.length - 1];
  }

  return {
    topCard,
    drawPile:
      skipped.length > 0
        ? shuffle([...remaining.slice(0, -1), ...skipped])
        : remaining.slice(0, -1),
  };
}
