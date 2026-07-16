import type {
  CrazyEightsView,
  PlayingCard,
  SafeUserInfo,
  StandardCardSuit,
  SwitchView,
} from "@shufflr/shared";

/**
 * Rotates `players` so the current user is first — matches `CardTableGame`’s
 * expectation that index 0 is “bottom” / the local player.
 */
export function playersForTable(players: SafeUserInfo[], myPlayerIndex: number): SafeUserInfo[] {
  if (myPlayerIndex < 0 || myPlayerIndex >= players.length) return players;
  return [...players.slice(myPlayerIndex), ...players.slice(0, myPlayerIndex)];
}

export function crazyEightsCanPlay(
  card: PlayingCard,
  activeSuit: StandardCardSuit,
  top: PlayingCard,
): boolean {
  return card.rank === "8" || card.suit === activeSuit || card.rank === top.rank;
}

export function crazyEightsValidHandIndices(view: CrazyEightsView): number[] {
  if (view.winner !== null) return [];
  const top = view.discardTop;
  return view.myHand
    .map((card, handIndex) => (crazyEightsCanPlay(card, view.activeSuit, top) ? handIndex : -1))
    .filter((i) => i >= 0);
}

function isBlackJack(c: PlayingCard): boolean {
  return c.rank === "J" && (c.suit === "spades" || c.suit === "clubs");
}

function isRedJack(c: PlayingCard): boolean {
  return c.rank === "J" && (c.suit === "hearts" || c.suit === "diamonds");
}

export function switchCanPlay(card: PlayingCard, view: SwitchView, top: PlayingCard): boolean {
  if (view.pendingDraw?.type === "draw2") return card.rank === "2";
  if (view.pendingDraw?.type === "blackJack") return isBlackJack(card) || isRedJack(card);
  return card.rank === "A" || card.suit === view.activeSuit || card.rank === top.rank;
}

export function switchValidHandIndices(view: SwitchView): number[] {
  if (view.winner !== null) return [];
  const top = view.discardTop;
  return view.myHand
    .map((card, handIndex) => (switchCanPlay(card, view, top) ? handIndex : -1))
    .filter((i) => i >= 0);
}

export const SUIT_CHOICES: StandardCardSuit[] = ["clubs", "diamonds", "hearts", "spades"];
