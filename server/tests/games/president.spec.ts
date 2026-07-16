import { describe, expect, it } from "vitest";
import { presidentLogic } from "../../src/games/president.ts";
import type { PlayingCard, PresidentState } from "@shufflr/shared";

// ── Helpers ───────────────────────────────────────────────────────────────────

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

/**
 * Helper to build a sample 3-player playing-phase state.
 * Player 0's hand has a playable card (5♣ matching activeSuit "clubs") and a
 * higher card (K♠).  Players 1 and 2 each have one card.
 */
function makePlayingState(overrides: Partial<PresidentState> = {}): PresidentState {
  const numPlayers = 3;
  return {
    phase: "playing",
    round: 0,
    totalRounds: 3,
    hands: [[C("5", "clubs"), C("K", "spades")], [C("7", "hearts")], [C("9", "diamonds")]],
    roles: null,
    finishOrder: [],
    tradeStep: null,
    currentPlayer: 0,
    trickSize: null,
    trickTopRank: null,
    passedThisTrick: new Array(numPlayers).fill(false) as boolean[],
    lastPlayedBy: null,
    mustLeadThreeOfClubs: false,
    ...overrides,
  };
}

/**
 * Helper to build a sample 4-player trading-phase state.
 * roles: P=0, VP=1, VT=2, T=3
 * President (0) has a K and a 3.
 * Toilet (3) has an A (requested-able) and a 4.
 */
function makeTradingState(overrides: Partial<PresidentState> = {}): PresidentState {
  const numPlayers = 4;
  return {
    phase: "trading",
    round: 1,
    totalRounds: 3,
    hands: [
      [C("K", "spades"), C("3", "clubs")], // President (p0)
      [C("6", "hearts"), C("7", "diamonds")], // VP (p1)
      [C("4", "clubs"), C("5", "hearts")], // VT (p2)
      [C("A", "spades"), C("4", "diamonds")], // Toilet (p3)
    ],
    roles: ["president", "vicePresident", "viceToilet", "toilet"],
    finishOrder: [],
    tradeStep: "presidentRequesting",
    currentPlayer: 0, // President
    trickSize: null,
    trickTopRank: null,
    passedThisTrick: new Array(numPlayers).fill(false) as boolean[],
    lastPlayedBy: null,
    mustLeadThreeOfClubs: false,
    ...overrides,
  };
}

describe("President start()", () => {
  it("deals all 52 cards across players (3-player: 18+17+17)", () => {
    const state = presidentLogic.start(3);
    const total = state.hands.reduce((sum, h) => sum + h.length, 0);
    expect(total).toBe(52);
    // Uneven distribution: first player gets the extra card
    expect(state.hands[0]).toHaveLength(18);
    expect(state.hands[1]).toHaveLength(17);
    expect(state.hands[2]).toHaveLength(17);
  });

  it("deals all 52 cards evenly for 4 players (13 each)", () => {
    const state = presidentLogic.start(4);
    for (const hand of state.hands) {
      expect(hand).toHaveLength(13);
    }
  });

  it("gives the 3♣ holder the first turn", () => {
    // Run many times to verify the 3♣ holder is always chosen
    for (let i = 0; i < 50; i++) {
      const state = presidentLogic.start(3);
      const leader = state.currentPlayer;
      expect(state.hands[leader].some((c) => c.rank === "3" && c.suit === "clubs")).toBe(true);
    }
  });

  it("starts in playing phase, round 0, no roles, no trick", () => {
    const state = presidentLogic.start(3);
    expect(state.phase).toBe("playing");
    expect(state.round).toBe(0);
    expect(state.roles).toBeNull();
    expect(state.trickTopRank).toBeNull();
    expect(state.trickSize).toBeNull();
    expect(state.finishOrder).toHaveLength(0);
    expect(state.tradeStep).toBeNull();
    expect(state.mustLeadThreeOfClubs).toBe(true);
  });
});

describe("President playCards — rule logic checks", () => {
  it("opening play of a round must be exactly the 3 of clubs", () => {
    const state = makePlayingState({
      hands: [
        [C("3", "clubs"), C("3", "hearts"), C("K", "spades")],
        [C("7", "hearts")],
        [C("9", "diamonds")],
      ],
      mustLeadThreeOfClubs: true,
      trickTopRank: null,
      trickSize: null,
    });
    // Cannot open with any other single card
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [1] }, 0)).toBeNull();
    // Cannot open with multiple cards
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0, 1] }, 0)).toBeNull();
    // Must open with exactly 3 of clubs
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.mustLeadThreeOfClubs).toBe(false);
  });

  it("leading player can play any single card", () => {
    const state = makePlayingState();
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.hands[0]).toHaveLength(1); // 5♣ removed
    expect(next!.trickTopRank).toBe("5");
    expect(next!.trickSize).toBe(1);
    expect(next!.lastPlayedBy).toBe(0);
  });

  it("rejects play from wrong player", () => {
    const state = makePlayingState();
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 1)).toBeNull();
  });

  it("rejects out-of-range handIndex", () => {
    const state = makePlayingState();
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [5] }, 0)).toBeNull();
  });

  it("rejects duplicate handIndices", () => {
    const state = makePlayingState();
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0, 0] }, 0)).toBeNull();
  });

  it("rejects cards of different ranks in one play", () => {
    const state = makePlayingState({
      hands: [[C("5", "clubs"), C("K", "spades")], [C("7", "hearts")], [C("9", "diamonds")]],
    });
    // 5♣ and K♠ differ in rank — invalid
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0, 1] }, 0)).toBeNull();
  });

  it("rejects a card that does not beat the current trick", () => {
    const state = makePlayingState({
      hands: [[C("5", "clubs"), C("K", "spades")], [C("7", "hearts")], [C("9", "diamonds")]],
      trickTopRank: "9",
      trickSize: 1,
      lastPlayedBy: 2,
      currentPlayer: 0,
    });
    // 5♣ rank-value < 9 — invalid
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0)).toBeNull();
    // K♠ rank-value > 9 — valid
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [1] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickTopRank).toBe("K");
  });

  it("rejects a play with fewer cards than the current trick count", () => {
    // Trick has a pair on top; single card cannot beat it (lower count)
    const state = makePlayingState({
      hands: [
        [C("7", "clubs"), C("7", "hearts"), C("9", "spades")],
        [C("4", "hearts")],
        [C("4", "diamonds")],
      ],
      trickSize: 2,
      trickTopRank: "5",
      lastPlayedBy: 1,
      currentPlayer: 0,
    });
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0)).toBeNull();
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0, 1] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickSize).toBe(2);
    expect(next!.trickTopRank).toBe("7");
  });

  it("allows a higher-count set to beat a lower-count set", () => {
    // Single 7 on the trick; a pair of 3s (lower rank but more cards) beats it
    const state = makePlayingState({
      hands: [
        [C("3", "clubs"), C("3", "hearts"), C("5", "spades")],
        [C("4", "hearts")],
        [C("4", "diamonds")],
      ],
      trickSize: 1,
      trickTopRank: "7",
      lastPlayedBy: 1,
      currentPlayer: 0,
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0, 1] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickSize).toBe(2);
    expect(next!.trickTopRank).toBe("3");
  });

  it("allows a pair to be played when leading (sets trickSize to 2)", () => {
    const state = makePlayingState({
      hands: [
        [C("5", "clubs"), C("5", "hearts"), C("K", "spades")],
        [C("7", "hearts")],
        [C("9", "diamonds")],
      ],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0, 1] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickSize).toBe(2);
    expect(next!.trickTopRank).toBe("5");
  });
});

describe("President passing move", () => {
  it("cannot pass when leading (trickTopRank is null)", () => {
    const state = makePlayingState({ trickTopRank: null });
    expect(presidentLogic.update(state, { type: "pass" }, 0)).toBeNull();
  });

  it("can pass when not leading; advances to next player", () => {
    const state = makePlayingState({
      trickTopRank: "9",
      trickSize: 1,
      lastPlayedBy: 2,
      currentPlayer: 0,
    });
    const next = presidentLogic.update(state, { type: "pass" }, 0);
    expect(next).not.toBeNull();
    expect(next!.passedThisTrick[0]).toBe(true);
    expect(next!.currentPlayer).toBe(1);
  });

  it("trick clears when all other active players pass; lastPlayedBy leads", () => {
    // 3 players; player 1 played last; players 0 and 2 pass → trick over
    const state = makePlayingState({
      trickTopRank: "7",
      trickSize: 1,
      lastPlayedBy: 1,
      currentPlayer: 2,
      passedThisTrick: [true, false, false], // player 0 already passed
    });
    const next = presidentLogic.update(state, { type: "pass" }, 2);
    expect(next).not.toBeNull();
    // Trick cleared
    expect(next!.trickTopRank).toBeNull();
    expect(next!.trickSize).toBeNull();
    expect(next!.lastPlayedBy).toBeNull();
    // Player 1 (lastPlayedBy) now leads
    expect(next!.currentPlayer).toBe(1);
  });

  it("skips finished players when advancing after a pass", () => {
    // 3 players; player 1 has finished; player 0 passes; next active should be player 2
    const state = makePlayingState({
      trickTopRank: "7",
      trickSize: 1,
      lastPlayedBy: 2,
      currentPlayer: 0,
      finishOrder: [1],
    });
    const next = presidentLogic.update(state, { type: "pass" }, 0);
    expect(next).not.toBeNull();
    expect(next!.currentPlayer).toBe(2);
  });
});

describe("President finish order and round transitions", () => {
  it("adds player to finishOrder when they play their last card", () => {
    const state = makePlayingState({
      hands: [
        [C("5", "clubs")], // only one card — player 0 will finish
        [C("7", "hearts")],
        [C("9", "diamonds")],
      ],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.finishOrder).toContain(0);
  });

  it("round ends when all players finish; roles are assigned; round increments", () => {
    // 3 players; players 1 and 2 already finished; player 0 plays their last card
    const state = makePlayingState({
      hands: [
        [C("K", "clubs")], // only one card
        [],
        [],
      ],
      finishOrder: [1, 2],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    // Moved to round 1 with trading
    expect(next!.round).toBe(1);
    expect(next!.phase).toBe("trading");
    expect(next!.roles).not.toBeNull();
    expect(next!.tradeStep).toBe("presidentRequesting");
    // finishOrder resets for the new round
    expect(next!.finishOrder).toHaveLength(0);
  });

  it("game ends (phase=finished) after all 3 rounds complete", () => {
    const state = makePlayingState({
      round: 2, // last round
      hands: [[C("K", "clubs")], [], []],
      finishOrder: [1, 2],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("finished");
    expect(next!.roles).not.toBeNull();
  });

  it("isDone returns true only after phase=finished", () => {
    expect(presidentLogic.isDone(makePlayingState())).toBe(false);
    expect(presidentLogic.isDone(makePlayingState({ phase: "finished" }))).toBe(true);
  });
});

describe("President 2-bomb rules", () => {
  it("playing a 2 clears the trick immediately; same player leads next", () => {
    const state = makePlayingState({
      hands: [[C("2", "spades"), C("5", "clubs")], [C("7", "hearts")], [C("9", "diamonds")]],
      trickTopRank: "K",
      trickSize: 1,
      lastPlayedBy: 2,
      currentPlayer: 0,
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    // Trick cleared
    expect(next!.trickTopRank).toBeNull();
    expect(next!.trickSize).toBeNull();
    expect(next!.lastPlayedBy).toBeNull();
    // Player 0 (bomb player, still has a card) leads
    expect(next!.currentPlayer).toBe(0);
  });

  it("playing a 2 when leading also clears immediately; player leads again", () => {
    const state = makePlayingState({
      hands: [[C("2", "spades"), C("5", "clubs")], [C("7", "hearts")], [C("9", "diamonds")]],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickTopRank).toBeNull();
    expect(next!.currentPlayer).toBe(0);
  });

  it("bomb player who goes out hands lead to next active player", () => {
    const state = makePlayingState({
      hands: [
        [C("2", "spades")], // only card; will finish after bomb
        [C("7", "hearts")],
        [C("9", "diamonds")],
      ],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.finishOrder).toContain(0);
    // Next active player (1) leads
    expect(next!.currentPlayer).toBe(1);
  });

  it("single 2 is a bomb and beats any trick regardless of count", () => {
    // Trick has a pair of Ks; a single 2 should still be valid as a bomb
    const state = makePlayingState({
      hands: [[C("2", "spades"), C("5", "clubs")], [C("7", "hearts")], [C("9", "diamonds")]],
      trickSize: 2,
      trickTopRank: "K",
      lastPlayedBy: 2,
      currentPlayer: 0,
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    // Bomb clears the trick immediately
    expect(next!.trickTopRank).toBeNull();
    expect(next!.trickSize).toBeNull();
    expect(next!.currentPlayer).toBe(0); // bomb player leads again
  });

  it("pair of 2s clears a pair trick and same player leads again", () => {
    const state = makePlayingState({
      hands: [
        [C("2", "spades"), C("2", "hearts"), C("5", "clubs")],
        [C("7", "hearts"), C("7", "diamonds")],
        [C("9", "diamonds"), C("9", "clubs")],
      ],
      trickSize: 2,
      trickTopRank: "K",
      lastPlayedBy: 2,
      currentPlayer: 0,
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0, 1] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickTopRank).toBeNull();
    expect(next!.trickSize).toBeNull();
    expect(next!.currentPlayer).toBe(0);
  });

  it("triple of 2s clears a triple trick and same player leads again", () => {
    const state = makePlayingState({
      hands: [
        [C("2", "spades"), C("2", "hearts"), C("2", "clubs"), C("5", "clubs")],
        [C("7", "hearts"), C("7", "diamonds"), C("7", "clubs")],
        [C("9", "diamonds"), C("9", "clubs"), C("9", "hearts")],
      ],
      trickSize: 3,
      trickTopRank: "A",
      lastPlayedBy: 2,
      currentPlayer: 0,
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0, 1, 2] }, 0);
    expect(next).not.toBeNull();
    expect(next!.trickTopRank).toBeNull();
    expect(next!.trickSize).toBeNull();
    expect(next!.currentPlayer).toBe(0);
  });
});

describe("President trading phase", () => {
  it("President can request a card present in Toilet's hand", () => {
    const state = makeTradingState();
    const next = presidentLogic.update(state, { type: "requestCard", rank: "A" }, 0);
    expect(next).not.toBeNull();
    // A♠ moved from Toilet (p3) to President (p0)
    expect(next!.hands[0].some((c) => c.rank === "A")).toBe(true);
    expect(next!.hands[3].every((c) => c.rank !== "A")).toBe(true);
    // Moved to presidentReturning; currentPlayer still President
    expect(next!.tradeStep).toBe("presidentReturning");
    expect(next!.currentPlayer).toBe(0);
  });

  it("requestCard is rejected from wrong player", () => {
    const state = makeTradingState();
    // Player 1 (VP) cannot act on presidentRequesting step
    expect(presidentLogic.update(state, { type: "requestCard", rank: "A" }, 1)).toBeNull();
  });

  it("if requested rank not in Toilet's hand, trade is skipped; moves to vpRequesting", () => {
    const state = makeTradingState(); // Toilet has A and 4; request a K (not present)
    const next = presidentLogic.update(state, { type: "requestCard", rank: "K" }, 0);
    expect(next).not.toBeNull();
    expect(next!.tradeStep).toBe("vpRequesting");
    expect(next!.currentPlayer).toBe(1); // VP
    // No cards moved
    expect(next!.hands[0]).toEqual(state.hands[0]);
    expect(next!.hands[3]).toEqual(state.hands[3]);
  });

  it("President returns a card to Toilet; moves to vpRequesting", () => {
    const state = makeTradingState({ tradeStep: "presidentReturning" });
    // President (p0) returns their 3♣ (handIndex 1)
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 1 }, 0);
    expect(next).not.toBeNull();
    // 3♣ moved from President to Toilet
    expect(next!.hands[0].every((c) => c.rank !== "3")).toBe(true);
    expect(next!.hands[3].some((c) => c.rank === "3")).toBe(true);
    // Moves to VP step
    expect(next!.tradeStep).toBe("vpRequesting");
    expect(next!.currentPlayer).toBe(1); // VP
  });

  it("returnCard with out-of-range index is rejected", () => {
    const state = makeTradingState({ tradeStep: "presidentReturning" });
    expect(presidentLogic.update(state, { type: "returnCard", handIndex: 99 }, 0)).toBeNull();
  });

  it("VP requests from VT; VT's card is transferred to VP", () => {
    const state = makeTradingState({ tradeStep: "vpRequesting", currentPlayer: 1 });
    const next = presidentLogic.update(state, { type: "requestCard", rank: "4" }, 1);
    expect(next).not.toBeNull();
    // 4♣ moved from VT (p2) to VP (p1)
    expect(next!.hands[1].some((c) => c.rank === "4")).toBe(true);
    expect(next!.tradeStep).toBe("vpReturning");
    expect(next!.currentPlayer).toBe(1);
  });

  it("VP returns card to VT; trading finishes; phase becomes playing, President leads", () => {
    const state = makeTradingState({ tradeStep: "vpReturning", currentPlayer: 1 });
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 0 }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.tradeStep).toBeNull();
    // President (p0) leads
    expect(next!.currentPlayer).toBe(0);
    // Trick state reset
    expect(next!.trickTopRank).toBeNull();
    expect(next!.finishOrder).toHaveLength(0);
  });

  it("3-player: only President↔Toilet trade; after presidentReturning goes straight to playing", () => {
    const state: PresidentState = {
      phase: "trading",
      round: 1,
      totalRounds: 3,
      hands: [
        [C("K", "spades"), C("3", "clubs")], // President (p0)
        [C("6", "hearts"), C("7", "diamonds")], // Middler (p1)
        [C("A", "spades"), C("4", "diamonds")], // Toilet (p2)
      ],
      roles: ["president", "middler", "toilet"],
      finishOrder: [],
      tradeStep: "presidentReturning",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
    };
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 1 }, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    // Holder of 3♣ (p2) leads
    expect(next!.currentPlayer).toBe(2);
  });

  it("3-player: if President's request is not found, immediately starts playing with President leading", () => {
    const state: PresidentState = {
      phase: "trading",
      round: 1,
      totalRounds: 3,
      hands: [
        [C("K", "spades")],
        [C("6", "hearts")],
        [C("4", "diamonds")], // Toilet; does not have a K
      ],
      roles: ["president", "middler", "toilet"],
      finishOrder: [],
      tradeStep: "presidentRequesting",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
    };
    const next = presidentLogic.update(state, { type: "requestCard", rank: "K" }, 0);
    // Toilet has no K; skip straight to playing
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.currentPlayer).toBe(0); // President
  });
});

describe("President role assignment", () => {
  it("assigns President to the player who finished first, Toilet to last (3-player)", () => {
    const state = makePlayingState({
      round: 2, // last round, so we can read final roles
      hands: [[C("K", "clubs")], [], []],
      finishOrder: [1, 2], // p1 first, p2 second
    });
    // p0 plays their last card — finishOrder becomes [1, 2, 0]
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.roles![1]).toBe("president");
    expect(next!.roles![2]).toBe("middler");
    expect(next!.roles![0]).toBe("toilet");
  });

  it("assigns correct 4-player roles (P, VP, VT, T)", () => {
    const state: PresidentState = {
      phase: "playing",
      round: 2,
      totalRounds: 3,
      hands: [[C("K", "clubs")], [], [], []],
      roles: ["president", "vicePresident", "viceToilet", "toilet"],
      finishOrder: [1, 2, 3],
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
    };
    // p0 goes last → finishOrder becomes [1, 2, 3, 0]
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.roles![1]).toBe("president");
    expect(next!.roles![2]).toBe("vicePresident");
    expect(next!.roles![3]).toBe("viceToilet");
    expect(next!.roles![0]).toBe("toilet");
  });
});

describe("President viewAs and tagView", () => {
  it("viewAs exposes only the viewing player's hand", () => {
    const state = makePlayingState();
    const view = presidentLogic.viewAs(state, 0);
    expect(view.myHand).toEqual(state.hands[0]);
    expect(view.myIndex).toBe(0);
    expect(view.handCounts).toEqual([2, 1, 1]);
  });

  it("viewAs as watcher (playerIndex=-1) gives empty hand", () => {
    const state = makePlayingState();
    const view = presidentLogic.viewAs(state, -1);
    expect(view.myHand).toHaveLength(0);
  });

  it("tagView wraps the view with type='president'", () => {
    const state = makePlayingState();
    const view = presidentLogic.viewAs(state, 0);
    const tagged = presidentLogic.tagView(view);
    expect(tagged.type).toBe("president");
    expect(tagged.view).toBe(view);
  });
});

describe("President describeMove", () => {
  it("describes a pass move", () => {
    const state = makePlayingState({ trickTopRank: "7", trickSize: 1, lastPlayedBy: 1 });
    const next = presidentLogic.update(state, { type: "pass" }, 0)!;
    expect(presidentLogic.describeMove(state, next, { type: "pass" }, 0)).toBe(" passed");
  });

  it("describes a playCards move with card names", () => {
    const state = makePlayingState();
    const move = { type: "playCards" as const, handIndices: [0] };
    const next = presidentLogic.update(state, move, 0)!;
    expect(presidentLogic.describeMove(state, next, move, 0)).toContain("5 of clubs");
  });

  it("describes a requestCard move with rank", () => {
    const state = makeTradingState();
    const move = { type: "requestCard" as const, rank: "A" as const };
    const next = presidentLogic.update(state, move, 0)!;
    expect(presidentLogic.describeMove(state, next, move, 0)).toContain("A");
  });

  it("describes a returnCard move with card name", () => {
    const state = makeTradingState({ tradeStep: "presidentReturning" });
    const move = { type: "returnCard" as const, handIndex: 1 };
    const next = presidentLogic.update(state, move, 0)!;
    expect(presidentLogic.describeMove(state, next, move, 0)).toContain("3 of clubs");
  });

  it("returns unknown move description for bad payload", () => {
    const state = makePlayingState();
    expect(presidentLogic.describeMove(state, state, { type: "bogus" }, 0)).toContain("unknown");
  });
});

describe("President update — general rejections", () => {
  it("returns null when game is finished", () => {
    const state = makePlayingState({ phase: "finished" });
    expect(presidentLogic.update(state, { type: "pass" }, 0)).toBeNull();
  });

  it("returns null for malformed payload", () => {
    const state = makePlayingState({ trickTopRank: "7", trickSize: 1, lastPlayedBy: 1 });
    expect(presidentLogic.update(state, { type: "invalid" }, 0)).toBeNull();
    expect(presidentLogic.update(state, null, 0)).toBeNull();
    expect(presidentLogic.update(state, 42, 0)).toBeNull();
  });

  it("returns null when playing move type submitted during trading phase", () => {
    const state = makeTradingState();
    expect(presidentLogic.update(state, { type: "pass" }, 0)).toBeNull();
    expect(presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0)).toBeNull();
  });

  it("returns null when trading move type submitted during playing phase", () => {
    const state = makePlayingState();
    expect(presidentLogic.update(state, { type: "requestCard", rank: "A" }, 0)).toBeNull();
  });
});

describe("President 5-player and 6-player roles", () => {
  it("assigns correct 5-player roles (P, VP, M, VT, T)", () => {
    const state: PresidentState = {
      phase: "playing",
      round: 2,
      totalRounds: 3,
      hands: [[C("K", "clubs")], [], [], [], []],
      roles: null,
      finishOrder: [1, 2, 3, 4],
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
    };
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.roles![1]).toBe("president");
    expect(next!.roles![2]).toBe("vicePresident");
    expect(next!.roles![3]).toBe("middler");
    expect(next!.roles![4]).toBe("viceToilet");
    expect(next!.roles![0]).toBe("toilet");
  });

  it("assigns correct 6-player roles (P, VP, M, M, VT, T)", () => {
    const state: PresidentState = {
      phase: "playing",
      round: 2,
      totalRounds: 3,
      hands: [[C("K", "clubs")], [], [], [], [], []],
      roles: null,
      finishOrder: [1, 2, 3, 4, 5],
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
    };
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    expect(next!.roles![1]).toBe("president");
    expect(next!.roles![2]).toBe("vicePresident");
    expect(next!.roles![3]).toBe("middler");
    expect(next!.roles![4]).toBe("middler");
    expect(next!.roles![5]).toBe("viceToilet");
    expect(next!.roles![0]).toBe("toilet");
  });
});

describe("President twoAsLastCardIsToilet option", () => {
  it("demotes a player who went out with a 2 to last in finish order", () => {
    const state: PresidentState = {
      phase: "playing",
      round: 0,
      totalRounds: 3,
      hands: [[C("2", "clubs")], [], []],
      roles: null,
      finishOrder: [1, 2],
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: true, doubleTrade: false },
      wentOutWith2: [],
    };
    // Player 0 finishes first overall (went out earlier via trick order), but uses a 2
    // Actually, player 1 went out first, 2 second; player 0 goes out now with a 2
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    // finishOrder would be [1, 2, 0]; player 0 went out with 2 → demoted to last
    // Normal: [1, 2]; demoted: [0] → final: [1, 2, 0] (same in this case since 0 is already last)
    expect(next!.roles).not.toBeNull();
  });

  it("demotes an early finisher who went out with a 2 behind others", () => {
    // Player 1 went out first (with a 2), player 2 second, player 0 goes out last
    const state: PresidentState = {
      phase: "playing",
      round: 0,
      totalRounds: 3,
      hands: [[C("K", "clubs")], [], []],
      roles: null,
      finishOrder: [1, 2],
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: true, doubleTrade: false },
      wentOutWith2: [1],
    };
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    // finishOrder: [1, 2, 0] → demoted 1 to end → [2, 0, 1]
    // So player 2 = president, player 0 = middler, player 1 = toilet
    expect(next!.roles![2]).toBe("president");
    expect(next!.roles![0]).toBe("middler");
    expect(next!.roles![1]).toBe("toilet");
  });
});

describe("President doubleTrade option", () => {
  function makeDoubleTradingState(overrides: Partial<PresidentState> = {}): PresidentState {
    return {
      phase: "trading",
      round: 1,
      totalRounds: 3,
      hands: [
        [C("K", "spades"), C("3", "clubs"), C("5", "hearts")],
        [C("6", "hearts"), C("7", "diamonds"), C("8", "clubs")],
        [C("4", "clubs"), C("5", "hearts"), C("9", "spades")],
        [C("A", "spades"), C("4", "diamonds"), C("10", "hearts")],
      ],
      roles: ["president", "vicePresident", "viceToilet", "toilet"],
      finishOrder: [],
      tradeStep: "presidentRequesting",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false],
      lastPlayedBy: null,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: true },
      completedTrades: { president: 0, vp: 0 },
      ...overrides,
    };
  }

  it("president gets a second trade round when doubleTrade is on", () => {
    const state = makeDoubleTradingState({ tradeStep: "presidentReturning" });
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 1 }, 0);
    expect(next).not.toBeNull();
    // First return done → completedTrades.president = 1 < 2, so goes back to presidentRequesting
    expect(next!.tradeStep).toBe("presidentRequesting");
    expect(next!.completedTrades!.president).toBe(1);
    expect(next!.currentPlayer).toBe(0);
  });

  it("president moves to vpRequesting after second trade when doubleTrade is on", () => {
    const state = makeDoubleTradingState({
      tradeStep: "presidentReturning",
      completedTrades: { president: 1, vp: 0 },
    });
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 1 }, 0);
    expect(next).not.toBeNull();
    // Second return done → president = 2, maxTrades = 2 → move to VP
    expect(next!.tradeStep).toBe("vpRequesting");
    expect(next!.currentPlayer).toBe(1);
  });

  it("VP gets a second trade round when doubleTrade is on", () => {
    const state = makeDoubleTradingState({
      tradeStep: "vpReturning",
      currentPlayer: 1,
      completedTrades: { president: 2, vp: 0 },
    });
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 0 }, 1);
    expect(next).not.toBeNull();
    expect(next!.tradeStep).toBe("vpRequesting");
    expect(next!.completedTrades!.vp).toBe(1);
    expect(next!.currentPlayer).toBe(1);
  });

  it("VP finishes second trade and game moves to playing phase", () => {
    const state = makeDoubleTradingState({
      tradeStep: "vpReturning",
      currentPlayer: 1,
      completedTrades: { president: 2, vp: 1 },
    });
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 0 }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.tradeStep).toBeNull();
  });

  it("president skip with doubleTrade allows another attempt", () => {
    const state = makeDoubleTradingState();
    // Request a rank Toilet doesn't have → skip
    const next = presidentLogic.update(state, { type: "requestCard", rank: "2" }, 0);
    expect(next).not.toBeNull();
    // First skip → completedTrades.president = 1 < 2, back to presidentRequesting
    expect(next!.tradeStep).toBe("presidentRequesting");
    expect(next!.completedTrades!.president).toBe(1);
  });

  it("president skip on second attempt with doubleTrade moves to vpRequesting", () => {
    const state = makeDoubleTradingState({
      completedTrades: { president: 1, vp: 0 },
    });
    const next = presidentLogic.update(state, { type: "requestCard", rank: "2" }, 0);
    expect(next).not.toBeNull();
    expect(next!.tradeStep).toBe("vpRequesting");
    expect(next!.currentPlayer).toBe(1);
  });

  it("VP skip with doubleTrade allows another attempt", () => {
    const state = makeDoubleTradingState({
      tradeStep: "vpRequesting",
      currentPlayer: 1,
      completedTrades: { president: 2, vp: 0 },
    });
    // VT hand has [4♣, 5♥, 9♠]; request a 2 that VT doesn't have
    const next = presidentLogic.update(state, { type: "requestCard", rank: "2" }, 1);
    expect(next).not.toBeNull();
    expect(next!.tradeStep).toBe("vpRequesting");
    expect(next!.completedTrades!.vp).toBe(1);
  });

  it("VP skip on second attempt with doubleTrade starts playing", () => {
    const state = makeDoubleTradingState({
      tradeStep: "vpRequesting",
      currentPlayer: 1,
      completedTrades: { president: 2, vp: 1 },
    });
    const next = presidentLogic.update(state, { type: "requestCard", rank: "2" }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.tradeStep).toBeNull();
  });
});

describe("President describeMove — multi-card plays", () => {
  it("describes a pair play with both card names", () => {
    const state = makePlayingState({
      hands: [
        [C("7", "clubs"), C("7", "hearts"), C("K", "spades")],
        [C("4", "hearts")],
        [C("4", "diamonds")],
      ],
    });
    const move = { type: "playCards" as const, handIndices: [0, 1] };
    const next = presidentLogic.update(state, move, 0)!;
    const desc = presidentLogic.describeMove(state, next, move, 0);
    expect(desc).toContain("7 of clubs");
    expect(desc).toContain("7 of hearts");
  });
});

describe("President start with custom options", () => {
  it("stores parsed options when valid options are provided", () => {
    const state = presidentLogic.start(4, { twoAsLastCardIsToilet: true, doubleTrade: true });
    const view = presidentLogic.viewAs(state, 0);
    expect(view.options.twoAsLastCardIsToilet).toBe(true);
    expect(view.options.doubleTrade).toBe(true);
  });

  it("falls back to defaults when options are invalid", () => {
    const state = presidentLogic.start(4, { invalid: true });
    const view = presidentLogic.viewAs(state, 0);
    expect(view.options.twoAsLastCardIsToilet).toBe(false);
    expect(view.options.doubleTrade).toBe(false);
  });

  it("viewAs exposes completedTrades (zero defaults)", () => {
    const state = makePlayingState();
    const view = presidentLogic.viewAs(state, 0);
    expect(view.completedTrades).toEqual({ president: 0, vp: 0 });
  });
});

describe("President trick auto-clear edge cases", () => {
  it("trick clears immediately after a play if all other active players are finished", () => {
    // Players 1 and 2 are finished; player 0 plays — they're the only active player left
    const state = makePlayingState({
      hands: [[C("7", "clubs"), C("9", "hearts")], [], []],
      finishOrder: [1, 2],
      trickTopRank: null,
      trickSize: null,
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0);
    expect(next).not.toBeNull();
    // Trick clears; player 0 leads again
    expect(next!.trickTopRank).toBeNull();
    expect(next!.currentPlayer).toBe(0);
  });

  it("new round's hands have all 52 cards dealt", () => {
    // Trigger round transition and verify new hands
    const state = makePlayingState({
      round: 0,
      hands: [[C("K", "clubs")], [], []],
      finishOrder: [1, 2],
    });
    const next = presidentLogic.update(state, { type: "playCards", handIndices: [0] }, 0)!;
    expect(next.phase).toBe("trading");
    const total = next.hands.reduce((sum, h) => sum + h.length, 0);
    expect(total).toBe(52);
  });

  it("mustLeadThreeOfClubs is false after trading (round 2+ does not force 3♣ opening)", () => {
    // Simulate trading completing in round 1
    const state = makeTradingState({ tradeStep: "vpReturning", currentPlayer: 1 });
    const next = presidentLogic.update(state, { type: "returnCard", handIndex: 0 }, 1)!;
    expect(next.phase).toBe("playing");
    expect(next.mustLeadThreeOfClubs).toBe(false);
  });

  it("hands are sorted by rank after dealing (start)", () => {
    const rankOrder = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
    for (let i = 0; i < 20; i++) {
      const state = presidentLogic.start(3);
      for (const hand of state.hands) {
        for (let j = 0; j < hand.length - 1; j++) {
          const curr = hand[j];
          const next = hand[j + 1];
          if (curr && next) {
            expect(rankOrder.indexOf(curr.rank)).toBeLessThanOrEqual(rankOrder.indexOf(next.rank));
          }
        }
      }
    }
  });

  it("returns null when requestCard is sent during presidentReturning", () => {
    const state = makeTradingState({ tradeStep: "presidentReturning" });
    const result = presidentLogic.update(state, { type: "requestCard", rank: "A" }, 0);
    expect(result).toBeNull();
  });

  it("returns null when returnCard is sent during presidentRequesting", () => {
    const state = makeTradingState({ tradeStep: "presidentRequesting" });
    const result = presidentLogic.update(state, { type: "returnCard", handIndex: 0 }, 0);
    expect(result).toBeNull();
  });

  it("returns null when update is called with an unrecognized phase", () => {
    const state = makePlayingState({
      phase: "unknown" as unknown as PresidentState["phase"],
    });
    const result = presidentLogic.update(state, { type: "pass" }, 0);
    expect(result).toBeNull();
  });

  it("describeMove returns unknown for an unparseable move", () => {
    const state = makePlayingState();
    const desc = presidentLogic.describeMove(state, state, { type: "unknownType" }, 0);
    expect(desc).toBe(" made an unknown move");
  });

  it("describeMove returns generic text when playCards card refs are missing", () => {
    const state = makePlayingState();
    const desc = presidentLogic.describeMove(
      state,
      state,
      { type: "playCards", handIndices: [99, 100] },
      0,
    );
    expect(desc).toBe(" played cards");
  });

  it("hands are sorted by rank after a trade card transfer", () => {
    // President requests A from Toilet; President's hand should be sorted after receiving it
    const state = makeTradingState(); // p0: [K♠, 3♣], p3: [A♠, 4♦]
    const next = presidentLogic.update(state, { type: "requestCard", rank: "A" }, 0)!;
    // p0 now has [K♠, 3♣, A♠] → sorted: [3♣, K♠, A♠]
    const rankOrder = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
    const hand = next.hands[0];
    for (let j = 0; j < hand.length - 1; j++) {
      const curr = hand[j];
      const nextCard = hand[j + 1];
      if (curr && nextCard) {
        expect(rankOrder.indexOf(curr.rank)).toBeLessThanOrEqual(rankOrder.indexOf(nextCard.rank));
      }
    }
  });
});
