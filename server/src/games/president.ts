import { GameService } from "./gameServiceManager.ts";
import type {
  CardRank,
  PlayingCard,
  PresidentOptions,
  PresidentRole,
  PresidentState,
  PresidentTradeStep,
  PresidentView,
} from "@shufflr/shared";
import {
  gamePlayerLimits,
  presidentDefaultOptions,
  zPresidentMove,
  zPresidentOptions,
} from "@shufflr/shared";
import type { GameLogic } from "./gameLogic.ts";
import { buildDeck, removeCardsByIndices } from "./cardGameLogic.ts";

const PRESIDENT_CARD_RANKS: CardRank[] = [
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

// Helper to convert rank to value for president
function rankValue(rank: CardRank): number {
  const idx = PRESIDENT_CARD_RANKS.indexOf(rank);
  return idx; // joker is -1
}

/** Sort a hand by rank value (3 lowest → 2 highest). */
function sortHand(hand: PlayingCard[]): PlayingCard[] {
  return [...hand].sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
}

function dealHands(numPlayers: number): PlayingCard[][] {
  const deck = buildDeck();
  const hands: PlayingCard[][] = Array.from({ length: numPlayers }, () => []);
  for (let i = 0; i < deck.length; i++) {
    hands[i % numPlayers].push(deck[i]);
  }
  return hands.map(sortHand);
}

// The player with the 3 of clubs starts the first round before a president is assigned
function findPlayerWith3Clubs(hands: PlayingCard[][]): number {
  for (let i = 0; i < hands.length; i++) {
    if (hands[i].some((c) => c.rank === "3" && c.suit === "clubs")) return i;
  }
  return 0;
}

function isThreeOfClubs(card: PlayingCard): boolean {
  return card.rank === "3" && card.suit === "clubs";
}

// Depending on number of players, these are the assigned roles
function rolesForCount(n: number): PresidentRole[] {
  switch (n) {
    case 3:
      return ["president", "middler", "toilet"];
    case 4:
      return ["president", "vicePresident", "viceToilet", "toilet"];
    case 5:
      return ["president", "vicePresident", "middler", "viceToilet", "toilet"];
    default:
      return ["president", "vicePresident", "middler", "middler", "viceToilet", "toilet"];
  }
}

/** Build a roles array indexed by playerIndex from the finish order of a round. */
function assignRoles(finishOrder: number[], numPlayers: number): PresidentRole[] {
  const byPosition = rolesForCount(numPlayers);
  const roles: PresidentRole[] = new Array(numPlayers).fill("middler") as PresidentRole[];
  for (let i = 0; i < finishOrder.length; i++) {
    const playerIdx = finishOrder[i];
    if (playerIdx !== undefined) roles[playerIdx] = byPosition[i] ?? "middler";
  }
  return roles;
}

function indexOfRole(roles: PresidentRole[], role: PresidentRole): number {
  return roles.findIndex((r) => r === role);
}

/** Next player clockwise who has not yet finished (gotten rid of their cards). */
function nextActivePlayer(from: number, numPlayers: number, finishOrder: number[]): number {
  const finished = new Set(finishOrder);
  let next = (from + 1) % numPlayers;
  for (let i = 0; i < numPlayers; i++) {
    if (!finished.has(next)) return next;
    next = (next + 1) % numPlayers;
  }
  Error("[President][nextActivePlayer] everyone finished!");
  return next; // everyone finished (should not occur in normal play)
}

/**
 * Returns true when all non-finished players other than `lastPlayedBy` have
 * passed since the last play — meaning the trick is over.
 */
function isTrickOver(
  lastPlayedBy: number,
  numPlayers: number,
  finishOrder: number[],
  passedThisTrick: boolean[],
): boolean {
  const finished = new Set(finishOrder);
  for (let i = 0; i < numPlayers; i++) {
    if (i === lastPlayedBy) continue;
    if (finished.has(i)) continue;
    if (!passedThisTrick[i]) return false;
  }
  return true;
}

/** Validates that the given set of cards is a valid president move */
function isValidPlay(cards: PlayingCard[], state: PresidentState): boolean {
  if (cards.length === 0) return false;
  const rank = cards[0].rank;
  if (rank === "JOKER") return false;
  if (!cards.every((c) => c.rank === rank)) return false; // must all be same rank
  if (state.trickTopRank !== null) {
    // 2s are bombs — always valid regardless of count or current rank.
    if (rank === "2") return true;
    const currentCount = state.trickSize ?? 1;
    // A larger set always beats a smaller set; a smaller set never wins.
    if (cards.length > currentCount) return true;
    if (cards.length < currentCount) return false;
    // Same count: must be strictly higher rank.
    if (rankValue(rank) <= rankValue(state.trickTopRank)) return false;
  }
  return true;
}

function clearTrick(state: PresidentState, leader: number): PresidentState {
  return {
    ...state,
    trickSize: null,
    trickTopRank: null,
    passedThisTrick: new Array(state.hands.length).fill(false) as boolean[],
    lastPlayedBy: null,
    currentPlayer: leader,
  };
}

function startPlayingPhase(state: PresidentState): PresidentState {
  const leader = findPlayerWith3Clubs(state.hands);
  return {
    ...state,
    phase: "playing",
    tradeStep: null,
    currentPlayer: leader,
    trickSize: null,
    trickTopRank: null,
    passedThisTrick: new Array(state.hands.length).fill(false) as boolean[],
    lastPlayedBy: null,
    finishOrder: [],
    mustLeadThreeOfClubs: false, // only round 0 (set in start()) enforces 3♣ opening
    wentOutWith2: [],
  };
}

/** Returns the resolved options, falling back to defaults if absent. */
function getOptions(state: PresidentState): PresidentOptions {
  return state.options ?? presidentDefaultOptions;
}

/** Returns the resolved completedTrades, falling back to zeroes if absent. */
function getCompletedTrades(state: PresidentState): { president: number; vp: number } {
  return state.completedTrades ?? { president: 0, vp: 0 };
}

/**
 * Transition after a round ends: advance to the next round (with trading) or
 * end the game if all rounds are done. The `state.finishOrder` must already
 * contain the final round's finish order when this is called.
 */
function handleRoundEnd(state: PresidentState): PresidentState {
  const numPlayers = state.hands.length;
  const newRound = state.round + 1;
  const opts = getOptions(state);

  // Apply the twoAsLastCardIsToilet penalty: demote those players to the end
  let { finishOrder } = state;
  const wentOutWith2 = state.wentOutWith2 ?? [];
  if (opts.twoAsLastCardIsToilet && wentOutWith2.length > 0) {
    const penalized = new Set(wentOutWith2);
    const normal = finishOrder.filter((p) => !penalized.has(p));
    const demoted = finishOrder.filter((p) => penalized.has(p));
    finishOrder = [...normal, ...demoted];
  }

  const finalRoles = assignRoles(finishOrder, numPlayers);

  if (newRound >= state.totalRounds) {
    return { ...state, phase: "finished", roles: finalRoles };
  }

  const newHands = dealHands(numPlayers);
  const pIdx = indexOfRole(finalRoles, "president");

  return {
    ...state,
    round: newRound,
    hands: newHands,
    roles: finalRoles,
    finishOrder: [],
    phase: "trading",
    tradeStep: "presidentRequesting",
    currentPlayer: pIdx,
    trickSize: null,
    trickTopRank: null,
    passedThisTrick: new Array(numPlayers).fill(false) as boolean[],
    lastPlayedBy: null,
    wentOutWith2: [],
    completedTrades: { president: 0, vp: 0 },
  };
}

/** Advance to the next trade step, or start playing if trading is done. */
function advanceAfterReturn(state: PresidentState, newHands: PlayingCard[][]): PresidentState {
  const numPlayers = newHands.length;
  const roles = state.roles!;
  const opts = getOptions(state);
  const maxTrades = opts.doubleTrade ? 2 : 1;
  const isPresidentReturn = state.tradeStep === "presidentReturning";
  const ct = getCompletedTrades(state);

  if (isPresidentReturn) {
    const newCt = { ...ct, president: ct.president + 1 };
    if (newCt.president < maxTrades) {
      // Do another president ↔ toilet trade
      const pIdx = indexOfRole(roles, "president");
      return {
        ...state,
        hands: newHands,
        completedTrades: newCt,
        tradeStep: "presidentRequesting",
        currentPlayer: pIdx,
      };
    }
    if (numPlayers >= 4) {
      const vpIdx = indexOfRole(roles, "vicePresident");
      return {
        ...state,
        hands: newHands,
        completedTrades: newCt,
        tradeStep: "vpRequesting",
        currentPlayer: vpIdx,
      };
    }
    return startPlayingPhase({ ...state, hands: newHands, completedTrades: newCt });
  }

  // vpReturning
  const newCt = { ...ct, vp: ct.vp + 1 };
  if (newCt.vp < maxTrades) {
    // Do another VP ↔ viceToilet trade
    const vpIdx = indexOfRole(roles, "vicePresident");
    return {
      ...state,
      hands: newHands,
      completedTrades: newCt,
      tradeStep: "vpRequesting",
      currentPlayer: vpIdx,
    };
  }
  return startPlayingPhase({ ...state, hands: newHands, completedTrades: newCt });
}

/** Skip the current trade pair (requested card not found) and advance to the next. */
function skipTradePair(state: PresidentState): PresidentState {
  const numPlayers = state.hands.length;
  const roles = state.roles!;
  const opts = getOptions(state);
  const maxTrades = opts.doubleTrade ? 2 : 1;
  const isPresidentStep = state.tradeStep === "presidentRequesting";
  const ct = getCompletedTrades(state);

  if (isPresidentStep) {
    const newCt = { ...ct, president: ct.president + 1 };
    if (newCt.president < maxTrades) {
      // Allow another president trade attempt
      const pIdx = indexOfRole(roles, "president");
      return {
        ...state,
        completedTrades: newCt,
        tradeStep: "presidentRequesting",
        currentPlayer: pIdx,
      };
    }
    if (numPlayers >= 4) {
      const vpIdx = indexOfRole(roles, "vicePresident");
      return { ...state, completedTrades: newCt, tradeStep: "vpRequesting", currentPlayer: vpIdx };
    }
    return startPlayingPhase({ ...state, completedTrades: newCt });
  }

  // vpRequesting skip
  const newCt = { ...ct, vp: ct.vp + 1 };
  if (newCt.vp < maxTrades) {
    const vpIdx = indexOfRole(roles, "vicePresident");
    return {
      ...state,
      completedTrades: newCt,
      tradeStep: "vpRequesting",
      currentPlayer: vpIdx,
    };
  }
  return startPlayingPhase({ ...state, completedTrades: newCt });
}

function handleTradeMove(
  state: PresidentState,
  payload: unknown,
  playerIndex: number,
): PresidentState | null {
  const parsed = zPresidentMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  const roles = state.roles!;

  if (move.type === "requestCard") {
    if (state.tradeStep !== "presidentRequesting" && state.tradeStep !== "vpRequesting") {
      return null;
    }
    const isPresident = state.tradeStep === "presidentRequesting";
    const targetIdx = isPresident ? indexOfRole(roles, "toilet") : indexOfRole(roles, "viceToilet");
    const targetHand = state.hands[targetIdx];
    const cardIdx = targetHand.findIndex((c) => c.rank === move.rank);

    if (cardIdx < 0) {
      // Requested card not in target's hand — skip this trade pair
      return skipTradePair(state);
    }

    // Transfer the requested card from target to requester
    const card = targetHand[cardIdx];
    const newHands = [...state.hands];
    newHands[targetIdx] = [...targetHand.slice(0, cardIdx), ...targetHand.slice(cardIdx + 1)];
    newHands[playerIndex] = sortHand([...state.hands[playerIndex], card]);

    const nextStep: PresidentTradeStep = isPresident ? "presidentReturning" : "vpReturning";
    return { ...state, hands: newHands, tradeStep: nextStep };
  }

  if (move.type === "returnCard") {
    if (state.tradeStep !== "presidentReturning" && state.tradeStep !== "vpReturning") {
      return null;
    }
    const isPresident = state.tradeStep === "presidentReturning";
    const targetIdx = isPresident ? indexOfRole(roles, "toilet") : indexOfRole(roles, "viceToilet");

    const removed = removeCardsByIndices(state.hands[playerIndex], [move.handIndex]);
    if (!removed) return null;

    const newHands = [...state.hands];
    newHands[playerIndex] = removed.nextHand;
    const returnedCard = removed.cards[0];
    if (!returnedCard) return null;
    newHands[targetIdx] = sortHand([...state.hands[targetIdx], returnedCard]);

    return advanceAfterReturn(state, newHands);
  }

  return null;
}

function handlePlayMove(
  state: PresidentState,
  payload: unknown,
  playerIndex: number,
): PresidentState | null {
  const parsed = zPresidentMove.safeParse(payload);
  if (!parsed.success) return null;
  const move = parsed.data;
  const numPlayers = state.hands.length;

  if (move.type === "pass") {
    if (state.trickTopRank === null) return null; // cannot pass when leading
    const newPassed = [...state.passedThisTrick];
    newPassed[playerIndex] = true;

    if (
      state.lastPlayedBy !== null &&
      isTrickOver(state.lastPlayedBy, numPlayers, state.finishOrder, newPassed)
    ) {
      // All active players have passed — clear trick, lastPlayedBy leads
      const lastPlayer = state.lastPlayedBy;
      const finished = new Set(state.finishOrder);
      const leader = finished.has(lastPlayer)
        ? nextActivePlayer(lastPlayer, numPlayers, state.finishOrder)
        : lastPlayer;
      return clearTrick({ ...state, passedThisTrick: newPassed }, leader);
    }

    const next = nextActivePlayer(playerIndex, numPlayers, state.finishOrder);
    return { ...state, passedThisTrick: newPassed, currentPlayer: next };
  }

  if (move.type === "playCards") {
    const removed = removeCardsByIndices(state.hands[playerIndex], move.handIndices);
    if (!removed) return null;
    if (state.mustLeadThreeOfClubs) {
      const opening = removed.cards[0];
      if (removed.cards.length !== 1 || !opening || !isThreeOfClubs(opening)) return null;
    }
    if (!isValidPlay(removed.cards, state)) return null;

    const newHands = [...state.hands];
    newHands[playerIndex] = removed.nextHand;

    const playerFinished = removed.nextHand.length === 0;
    const newFinishOrder = playerFinished ? [...state.finishOrder, playerIndex] : state.finishOrder;

    const playedCard = removed.cards[0];
    if (!playedCard) return null;
    const rank = playedCard.rank;
    const isBomb = rank === "2";

    // Track players who emptied their hand with a 2 (twoAsLastCardIsToilet rule)
    const wentOutWith2 = state.wentOutWith2 ?? [];
    const newWentOutWith2 =
      isBomb && playerFinished ? [...wentOutWith2, playerIndex] : wentOutWith2;

    // Check if the whole round is done
    if (newFinishOrder.length === numPlayers) {
      return handleRoundEnd({
        ...state,
        hands: newHands,
        finishOrder: newFinishOrder,
        wentOutWith2: newWentOutWith2,
      });
    }

    const newPassed = new Array(numPlayers).fill(false) as boolean[];
    const postOpeningState = {
      ...state,
      mustLeadThreeOfClubs: false,
      wentOutWith2: newWentOutWith2,
    };

    if (isBomb) {
      // Bomb: trick clears immediately, same player (or next active) leads
      const leader = playerFinished
        ? nextActivePlayer(playerIndex, numPlayers, newFinishOrder)
        : playerIndex;
      return clearTrick(
        { ...postOpeningState, hands: newHands, finishOrder: newFinishOrder },
        leader,
      );
    }

    // Normal play: update trick state
    const trickNowOver = isTrickOver(playerIndex, numPlayers, newFinishOrder, newPassed);
    if (trickNowOver) {
      // All other active players are already finished — clear trick, this player leads
      const leader = playerFinished
        ? nextActivePlayer(playerIndex, numPlayers, newFinishOrder)
        : playerIndex;
      return clearTrick(
        { ...postOpeningState, hands: newHands, finishOrder: newFinishOrder },
        leader,
      );
    }

    const next = nextActivePlayer(playerIndex, numPlayers, newFinishOrder);
    return {
      ...postOpeningState,
      hands: newHands,
      finishOrder: newFinishOrder,
      trickSize: removed.cards.length,
      trickTopRank: rank,
      passedThisTrick: newPassed,
      lastPlayedBy: playerIndex,
      currentPlayer: next,
      mustLeadThreeOfClubs: false,
    };
  }

  return null;
}

function cardStr(card: PlayingCard): string {
  return `${card.rank} of ${card.suit}`;
}

function cardsStr(cards: PlayingCard[]): string {
  if (cards.length === 1 && cards[0]) return cardStr(cards[0]);
  return cards.map(cardStr).join(", ");
}

export const presidentLogic: GameLogic<PresidentState, PresidentView> = {
  minPlayers: gamePlayerLimits.president.min,
  maxPlayers: gamePlayerLimits.president.max,

  start: (numPlayers, rawOptions) => {
    const parsed = zPresidentOptions.safeParse(rawOptions);
    const options: PresidentOptions = parsed.success ? parsed.data : presidentDefaultOptions;
    const hands = dealHands(numPlayers);
    const firstPlayer = findPlayerWith3Clubs(hands);
    return {
      phase: "playing",
      round: 0,
      totalRounds: 3,
      hands,
      roles: null,
      finishOrder: [],
      tradeStep: null,
      currentPlayer: firstPlayer,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: new Array(numPlayers).fill(false) as boolean[],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: true,
      options,
      wentOutWith2: [],
      completedTrades: { president: 0, vp: 0 },
    };
  },

  update: (state, payload, playerIndex) => {
    if (playerIndex !== state.currentPlayer) return null;
    if (state.phase === "finished") return null;

    if (state.phase === "trading") return handleTradeMove(state, payload, playerIndex);
    if (state.phase === "playing") return handlePlayMove(state, payload, playerIndex);
    return null;
  },

  isDone: (state) => state.phase === "finished",

  viewAs: (state, playerIndex) => ({
    myHand: playerIndex >= 0 ? (state.hands[playerIndex] ?? []) : [],
    handCounts: state.hands.map((h) => h.length),
    myIndex: playerIndex,
    roles: state.roles,
    phase: state.phase,
    tradeStep: state.tradeStep,
    currentPlayer: state.currentPlayer,
    trickSize: state.trickSize,
    trickTopRank: state.trickTopRank,
    passedThisTrick: state.passedThisTrick,
    lastPlayedBy: state.lastPlayedBy,
    finishOrder: state.finishOrder,
    round: state.round,
    totalRounds: state.totalRounds,
    mustLeadThreeOfClubs: state.mustLeadThreeOfClubs,
    options: getOptions(state),
    completedTrades: getCompletedTrades(state),
  }),

  tagView: (view) => ({ type: "president", view }),

  describeMove: (prev, _next, payload, playerIndex) => {
    const parsed = zPresidentMove.safeParse(payload);
    if (!parsed.success) return " made an unknown move";
    const move = parsed.data;

    if (move.type === "pass") return " passed";

    if (move.type === "requestCard") {
      return ` requested a ${move.rank}`;
    }

    if (move.type === "returnCard") {
      const card = prev.hands[playerIndex]?.[move.handIndex];
      return card ? ` returned the ${cardStr(card)}` : " returned a card";
    }

    if (move.type === "playCards") {
      const cards = move.handIndices
        .map((i) => prev.hands[playerIndex]?.[i])
        .filter((c): c is PlayingCard => c !== undefined);
      const str = cards.length > 0 ? cardsStr(cards) : "cards";
      return ` played ${str}`;
    }

    return " made a move";
  },
};

export const presidentGameService = new GameService<PresidentState, PresidentView>(presidentLogic);
