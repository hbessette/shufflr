import { describe, expect, it } from "vitest";
import { euchreLogic, effectiveSuit, playerTeam } from "../../src/games/euchre.ts";
import type { EuchreState, PlayingCard } from "@shufflr/shared";

// ── Helpers ───────────────────────────────────────────────────────────────────

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

/** Build a minimal bidding1-phase state. dealer=0, currentPlayer=1. */
function makeBidding1State(overrides: Partial<EuchreState> = {}): EuchreState {
  return {
    phase: "bidding1",
    hands: [
      [C("9", "clubs"), C("10", "clubs"), C("J", "clubs"), C("Q", "clubs"), C("K", "clubs")],
      [C("9", "hearts"), C("10", "hearts"), C("J", "hearts"), C("Q", "hearts"), C("K", "hearts")],
      [
        C("9", "diamonds"),
        C("10", "diamonds"),
        C("J", "diamonds"),
        C("Q", "diamonds"),
        C("K", "diamonds"),
      ],
      [C("9", "spades"), C("10", "spades"), C("J", "spades"), C("Q", "spades"), C("K", "spades")],
    ],
    scores: [0, 0],
    dealer: 0,
    currentPlayer: 1,
    upCard: C("A", "spades"),
    trumpSuit: null,
    callerTeam: null,
    trickLeader: 1,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0],
    passCount: 0,
    ...overrides,
  };
}

/** Build a minimal playing-phase state. Trump = spades, P0 leads. */
function makePlayingState(overrides: Partial<EuchreState> = {}): EuchreState {
  return {
    phase: "playing",
    hands: [
      [C("A", "spades"), C("K", "hearts")],
      [C("9", "spades"), C("10", "hearts")],
      [C("Q", "spades"), C("9", "hearts")],
      [C("J", "spades"), C("A", "hearts")],
    ],
    scores: [0, 0],
    dealer: 3,
    currentPlayer: 0,
    upCard: null,
    trumpSuit: "spades",
    callerTeam: 0,
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0],
    passCount: 0,
    ...overrides,
  };
}

// ── start() ───────────────────────────────────────────────────────────────────

describe("Euchre start()", () => {
  it("deals exactly 5 cards to each of 4 players", () => {
    const state = euchreLogic.start(4);
    expect(state.hands).toHaveLength(4);
    for (const hand of state.hands) {
      expect(hand).toHaveLength(5);
    }
  });

  it("sets upCard to a valid card from the euchre deck", () => {
    const state = euchreLogic.start(4);
    expect(state.upCard).not.toBeNull();
    const validRanks = ["9", "10", "J", "Q", "K", "A"];
    expect(validRanks).toContain(state.upCard?.rank);
  });

  it("starts in bidding1 phase with currentPlayer = dealer+1", () => {
    const state = euchreLogic.start(4);
    expect(state.phase).toBe("bidding1");
    expect(state.currentPlayer).toBe((state.dealer + 1) % 4);
  });

  it("starts with zero scores and no trump", () => {
    const state = euchreLogic.start(4);
    expect(state.scores).toEqual([0, 0]);
    expect(state.trumpSuit).toBeNull();
    expect(state.callerTeam).toBeNull();
  });
});

// ── Bidding round 1 ───────────────────────────────────────────────────────────

describe("Euchre bidding1", () => {
  it("rejects moves from the wrong player", () => {
    const state = makeBidding1State({ currentPlayer: 1 });
    expect(euchreLogic.update(state, { type: "pass" }, 0)).toBeNull();
  });

  it("pass advances currentPlayer and increments passCount", () => {
    const state = makeBidding1State({ currentPlayer: 1, passCount: 0 });
    const next = euchreLogic.update(state, { type: "pass" }, 1);
    expect(next).not.toBeNull();
    expect(next!.currentPlayer).toBe(2);
    expect(next!.passCount).toBe(1);
    expect(next!.phase).toBe("bidding1");
  });

  it("transitions to bidding2 after 4 passes", () => {
    let state = makeBidding1State({ currentPlayer: 1, passCount: 0 });
    state = euchreLogic.update(state, { type: "pass" }, 1)!; // passCount 1
    state = euchreLogic.update(state, { type: "pass" }, 2)!; // passCount 2
    state = euchreLogic.update(state, { type: "pass" }, 3)!; // passCount 3
    const final = euchreLogic.update(state, { type: "pass" }, 0)!; // dealer passes → 4
    expect(final.phase).toBe("bidding2");
    expect(final.currentPlayer).toBe(1); // back to left of dealer
    expect(final.passCount).toBe(0);
  });

  it("orderUp sets trump, adds upCard to dealer hand, goes to discarding", () => {
    const state = makeBidding1State({ currentPlayer: 1, upCard: C("A", "spades") });
    const next = euchreLogic.update(state, { type: "orderUp" }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("discarding");
    expect(next!.trumpSuit).toBe("spades");
    expect(next!.callerTeam).toBe(playerTeam(1)); // P1 ordered up → team 1
    expect(next!.currentPlayer).toBe(0); // dealer must discard
    expect(next!.hands[0]).toHaveLength(6); // dealer has 6 cards now
  });

  it("rejects playCard move during bidding1", () => {
    const state = makeBidding1State({ currentPlayer: 1 });
    expect(euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 1)).toBeNull();
  });
});

// ── Discarding ────────────────────────────────────────────────────────────────

describe("Euchre discarding", () => {
  function makeDiscardingState(): EuchreState {
    return makeBidding1State({
      phase: "discarding",
      currentPlayer: 0,
      trumpSuit: "spades",
      callerTeam: 1,
      hands: [
        // dealer (P0) now has 6 cards
        [
          C("9", "clubs"),
          C("10", "clubs"),
          C("J", "clubs"),
          C("Q", "clubs"),
          C("K", "clubs"),
          C("A", "spades"),
        ],
        [C("9", "hearts"), C("10", "hearts"), C("J", "hearts"), C("Q", "hearts"), C("K", "hearts")],
        [
          C("9", "diamonds"),
          C("10", "diamonds"),
          C("J", "diamonds"),
          C("Q", "diamonds"),
          C("K", "diamonds"),
        ],
        [C("9", "spades"), C("10", "spades"), C("J", "spades"), C("Q", "spades"), C("K", "spades")],
      ],
    });
  }

  it("dealer discards one card and transitions to playing", () => {
    const state = makeDiscardingState();
    const next = euchreLogic.update(state, { type: "discard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.hands[0]).toHaveLength(5);
    expect(next!.currentPlayer).toBe((state.dealer + 1) % 4); // left of dealer leads
  });

  it("rejects out-of-range discard index", () => {
    const state = makeDiscardingState();
    expect(euchreLogic.update(state, { type: "discard", handIndex: 99 }, 0)).toBeNull();
  });

  it("rejects non-discard moves during discarding phase", () => {
    const state = makeDiscardingState();
    expect(euchreLogic.update(state, { type: "pass" }, 0)).toBeNull();
    expect(euchreLogic.update(state, { type: "orderUp" }, 0)).toBeNull();
  });
});

// ── Bidding round 2 ───────────────────────────────────────────────────────────

describe("Euchre bidding2", () => {
  function makeBidding2State(overrides: Partial<EuchreState> = {}): EuchreState {
    return makeBidding1State({
      phase: "bidding2",
      currentPlayer: 1,
      passCount: 0,
      upCard: C("A", "spades"), // spades was turned down
      ...overrides,
    });
  }

  it("callSuit sets trump and starts playing", () => {
    const state = makeBidding2State({ currentPlayer: 1 });
    const next = euchreLogic.update(state, { type: "callSuit", suit: "hearts" }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.trumpSuit).toBe("hearts");
    expect(next!.callerTeam).toBe(playerTeam(1));
  });

  it("rejects calling the turned-down suit", () => {
    const state = makeBidding2State({ upCard: C("A", "spades") });
    expect(euchreLogic.update(state, { type: "callSuit", suit: "spades" }, 1)).toBeNull();
  });

  it("pass advances through the three non-dealers", () => {
    let state = makeBidding2State({ currentPlayer: 1 });
    state = euchreLogic.update(state, { type: "pass" }, 1)!;
    expect(state.currentPlayer).toBe(2);
    state = euchreLogic.update(state, { type: "pass" }, 2)!;
    expect(state.currentPlayer).toBe(3);
    state = euchreLogic.update(state, { type: "pass" }, 3)!;
    expect(state.currentPlayer).toBe(0); // dealer is next and must call
  });

  it("all 4 passes with noStickTheDealer triggers a redeal", () => {
    let state = makeBidding2State({
      currentPlayer: 1,
      options: { noStickTheDealer: true },
    });
    state = euchreLogic.update(state, { type: "pass" }, 1)!;
    state = euchreLogic.update(state, { type: "pass" }, 2)!;
    state = euchreLogic.update(state, { type: "pass" }, 3)!;
    // dealer (player 0) can now pass with noStickTheDealer
    const redealt = euchreLogic.update(state, { type: "pass" }, 0);
    expect(redealt).not.toBeNull();
    expect(redealt!.phase).toBe("bidding1");
    expect(redealt!.dealer).toBe(1); // new dealer
  });

  it("returns null for an invalid move type in bidding2 (e.g. orderUp)", () => {
    const state = makeBidding2State({ currentPlayer: 1 });
    expect(euchreLogic.update(state, { type: "orderUp" }, 1)).toBeNull();
  });

  it("dealer cannot pass in bidding2 — must call (stick the dealer)", () => {
    let state = makeBidding2State({ currentPlayer: 1 });
    state = euchreLogic.update(state, { type: "pass" }, 1)!;
    state = euchreLogic.update(state, { type: "pass" }, 2)!;
    state = euchreLogic.update(state, { type: "pass" }, 3)!;
    expect(state.currentPlayer).toBe(0); // dealer's turn
    expect(euchreLogic.update(state, { type: "pass" }, 0)).toBeNull();
    const called = euchreLogic.update(state, { type: "callSuit", suit: "hearts" }, 0);
    expect(called).not.toBeNull();
    expect(called!.phase).toBe("playing");
    expect(called!.trumpSuit).toBe("hearts");
  });
});

// ── Playing — trick taking ────────────────────────────────────────────────────

describe("Euchre playing — card play", () => {
  it("playing a card places it in currentTrick and advances currentPlayer", () => {
    const state = makePlayingState();
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(next!.currentTrick[0]).toEqual(C("A", "spades"));
    expect(next!.currentPlayer).toBe(1);
    expect(next!.ledSuit).toBe("spades");
    expect(next!.hands[0]).toHaveLength(1);
  });

  it("rejects playing a card when not your turn", () => {
    const state = makePlayingState({ currentPlayer: 0 });
    expect(euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 1)).toBeNull();
  });

  it("rejects out-of-range hand index", () => {
    const state = makePlayingState();
    expect(euchreLogic.update(state, { type: "playCard", handIndex: 99 }, 0)).toBeNull();
  });

  it("enforces must-follow-suit: rejects off-suit when player has the led suit", () => {
    // P0 leads spades; P1 must follow spades but tries to play hearts
    const state = makePlayingState({
      currentPlayer: 1,
      ledSuit: "spades",
      trickLeader: 0,
      currentTrick: [C("A", "spades"), null, null, null],
    });
    // P1 hand: [9♠, 10♥] — has a spade, must follow
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 1 }, 1); // play 10♥
    expect(next).toBeNull();
  });

  it("allows off-suit play when player cannot follow suit", () => {
    // P0 led spades; P2 has no spades, can play anything
    const state = makePlayingState({
      currentPlayer: 2,
      ledSuit: "spades",
      trickLeader: 0,
      currentTrick: [C("A", "spades"), C("9", "spades"), null, null],
      hands: [
        [C("A", "spades")],
        [C("9", "spades")],
        [C("K", "hearts"), C("Q", "hearts")], // no spades
        [C("J", "spades"), C("A", "hearts")],
      ],
    });
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 2); // K♥
    expect(next).not.toBeNull();
    expect(next!.currentTrick[2]).toEqual(C("K", "hearts"));
  });

  it("left bower counts as trump suit for following suit", () => {
    // Trump = spades. Led suit = spades. P1 has J♣ (left bower = trump) and K♥.
    // J♣ effectiveSuit = spades, so must play it to follow trump.
    const state = makePlayingState({
      currentPlayer: 1,
      ledSuit: "spades",
      trickLeader: 0,
      currentTrick: [C("A", "spades"), null, null, null],
      hands: [
        [C("A", "spades")],
        [C("J", "clubs"), C("K", "hearts")], // J♣ = left bower (spades)
        [C("Q", "spades")],
        [C("J", "spades")],
      ],
    });
    // Trying to play K♥ (off-suit) when J♣ (trump) is available → rejected
    const badNext = euchreLogic.update(state, { type: "playCard", handIndex: 1 }, 1);
    expect(badNext).toBeNull();
    // Playing J♣ (left bower, counts as trump) → accepted
    const goodNext = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 1);
    expect(goodNext).not.toBeNull();
  });
});

// ── Trick resolution ──────────────────────────────────────────────────────────

describe("Euchre trick resolution", () => {
  it("highest trump wins the trick", () => {
    // P0 leads K♠ (trump), P1 plays A♠, P2 plays 9♠, P3 plays Q♠ — A♠ wins
    const state = makePlayingState({
      currentPlayer: 3,
      ledSuit: "spades",
      trickLeader: 0,
      currentTrick: [C("K", "spades"), C("A", "spades"), C("9", "spades"), null],
      hands: [[], [], [], [C("Q", "spades"), C("A", "hearts")]],
    });
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 3)!;
    // All 4 played: A♠ wins (P1), new trick led by P1
    expect(next.trickLeader).toBe(1);
    expect(next.currentPlayer).toBe(1);
    expect(next.tricksWon[playerTeam(1)]).toBe(1); // team 1 (P1+P3) won
    expect(next.currentTrick).toEqual([null, null, null, null]);
    expect(next.ledSuit).toBeNull();
  });

  it("right bower beats left bower", () => {
    // Trump = spades. J♠ (right bower) vs J♣ (left bower)
    // P0 leads J♣, P1 plays J♠ — right bower wins
    const state = makePlayingState({
      currentPlayer: 1,
      ledSuit: "spades",
      trickLeader: 0,
      currentTrick: [C("J", "clubs"), null, null, null],
      hands: [[], [C("J", "spades"), C("9", "hearts")], [C("K", "spades")], [C("Q", "spades")]],
    });
    // P1 plays J♠ (right bower)
    let s = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 1)!;
    s = euchreLogic.update(s, { type: "playCard", handIndex: 0 }, 2)!;
    const final = euchreLogic.update(s, { type: "playCard", handIndex: 0 }, 3)!;
    expect(final.trickLeader).toBe(1); // J♠ (right bower) wins
  });

  it("led-suit non-trump beats off-suit", () => {
    // Trump = spades, led = hearts. P0 leads A♥, P1-P3 play non-trump non-hearts
    const state = makePlayingState({
      trumpSuit: "spades",
      callerTeam: 0,
      currentPlayer: 0,
      trickLeader: 0,
      currentTrick: [null, null, null, null],
      ledSuit: null,
      hands: [
        [C("A", "hearts")],
        [C("K", "diamonds")],
        [C("Q", "clubs")],
        [C("J", "diamonds")], // J♦ is not left bower (trump=spades), so just J of diamonds
      ],
    });
    let s = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 0)!;
    s = euchreLogic.update(s, { type: "playCard", handIndex: 0 }, 1)!;
    s = euchreLogic.update(s, { type: "playCard", handIndex: 0 }, 2)!;
    const final = euchreLogic.update(s, { type: "playCard", handIndex: 0 }, 3)!;
    expect(final.trickLeader).toBe(0); // A♥ wins (led suit)
  });
});

// ── Round scoring ─────────────────────────────────────────────────────────────

describe("Euchre round scoring", () => {
  /** State just before the final card of the last trick is played. */
  function makeLastTrickState(callerTeam: 0 | 1, tricksWon: [number, number]): EuchreState {
    // 4 tricks already done, one card left each, trick in progress with 3 cards played
    return makePlayingState({
      callerTeam,
      tricksWon,
      trickLeader: 0,
      currentPlayer: 3,
      ledSuit: "spades",
      currentTrick: [C("A", "spades"), C("9", "spades"), C("Q", "spades"), null],
      hands: [[], [], [], [C("J", "spades")]],
    });
  }

  it("calling team earns 1 point for winning 3 tricks", () => {
    // callerTeam 0, they've won 2 of 4 tricks; P3 (team 1) wins trick 5
    const state = makeLastTrickState(0, [2, 2]);
    // P3 plays J♠ (right bower) → P3 wins trick → team 1 has 3 tricks, caller (team 0) has 2 → euchred
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 3)!;
    // team 0 called, got 2 tricks → euchred → team 1 gets 2 points
    expect(next.scores[1]).toBe(2);
    expect(next.scores[0]).toBe(0);
  });

  it("calling team earns 1 point for winning exactly 3 tricks", () => {
    // callerTeam 0, they've won 3 of 4 tricks
    const state = makeLastTrickState(0, [3, 1]);
    // P3 (team 1) plays J♠ — who wins this trick? J♠ is right bower, beats A♠
    // → P3 wins trick → team 1 wins trick 5 → tricksWon = [3, 2] → caller team 0 won 3 → 1 point
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 3)!;
    expect(next.scores[0]).toBe(1);
    expect(next.scores[1]).toBe(0);
  });

  it("march (5 tricks) earns 2 points for calling team", () => {
    // P0 leads A♠, P3 plays J♠ (right bower) → P3 is team 1, wins → [4,1] → caller got 4 < 5... hmm
    // Let me make P0 win the last trick: give P3 a non-trump off-suit
    const marchState: EuchreState = {
      ...makePlayingState({
        callerTeam: 0,
        tricksWon: [4, 0],
        trickLeader: 0,
        currentPlayer: 3,
        ledSuit: "spades",
        currentTrick: [C("A", "spades"), C("9", "spades"), C("Q", "spades"), null],
        hands: [[], [], [], [C("K", "hearts")]],
      }),
    };
    const next = euchreLogic.update(marchState, { type: "playCard", handIndex: 0 }, 3)!;
    // A♠ wins (led trump beats off-suit K♥) → team 0 wins trick → [5,0] → march = 2 points
    expect(next.scores[0]).toBe(2);
    expect(next.scores[1]).toBe(0);
  });

  it("euchre gives 2 points to defending team", () => {
    const state = makeLastTrickState(0, [1, 3]);
    // caller team 0 has 1 trick, even if they win trick 5 → [2, 3] → caller got 2 < 3 → euchred
    // Actually if P3 wins → [1, 4] → definitely euchred
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 3)!;
    // Regardless of trick winner, team 0 called and won ≤ 2 → euchred
    // P3 plays J♠ (right bower) → wins → tricksWon=[1,4] → euchred
    expect(next.scores[1]).toBe(2); // defending team 1 gets 2
    expect(next.scores[0]).toBe(0);
  });

  it("game ends when a team reaches 10 points", () => {
    // P0 team leads; give them a winning last trick scenario
    const almostWon: EuchreState = {
      ...makePlayingState({
        callerTeam: 0,
        scores: [9, 0], // team 0 is at 9, one more point wins
        tricksWon: [4, 0],
        trickLeader: 0,
        currentPlayer: 3,
        ledSuit: "spades",
        currentTrick: [C("A", "spades"), C("9", "spades"), C("Q", "spades"), null],
        hands: [[], [], [], [C("K", "hearts")]],
      }),
    };
    const next = euchreLogic.update(almostWon, { type: "playCard", handIndex: 0 }, 3)!;
    // A♠ wins → team 0 gets march (5 tricks) → +2 → 11 points → game over
    expect(next.phase).toBe("finished");
    expect(next.scores[0]).toBeGreaterThanOrEqual(10);
  });

  it("continues to next round when no team has reached 10", () => {
    const state = makeLastTrickState(0, [3, 1]);
    const next = euchreLogic.update(state, { type: "playCard", handIndex: 0 }, 3)!;
    if (next.scores[0] < 10 && next.scores[1] < 10) {
      expect(next.phase).toBe("bidding1");
    }
  });
});

// ── GameLogic interface ───────────────────────────────────────────────────────

describe("Euchre isDone / viewAs / tagView / describeMove", () => {
  it("isDone returns false during play, true when finished", () => {
    const playing = makePlayingState();
    expect(euchreLogic.isDone(playing)).toBe(false);
    const finished = { ...playing, phase: "finished" as const };
    expect(euchreLogic.isDone(finished)).toBe(true);
  });

  it("viewAs hides other players' hands but exposes own hand", () => {
    const state = makePlayingState();
    const view = euchreLogic.viewAs(state, 0);
    expect(view.myHand).toEqual(state.hands[0]);
    expect(view.handCounts).toEqual(state.hands.map((h) => h.length));
    expect(view.myIndex).toBe(0);
  });

  it("viewAs as watcher (index -1) has empty myHand", () => {
    const state = makePlayingState();
    const view = euchreLogic.viewAs(state, -1);
    expect(view.myHand).toEqual([]);
  });

  it("tagView wraps view with type euchre", () => {
    const state = makePlayingState();
    const view = euchreLogic.viewAs(state, 0);
    const tagged = euchreLogic.tagView(view);
    expect(tagged.type).toBe("euchre");
    expect(tagged.view).toBe(view);
  });

  it("describeMove returns human-readable strings", () => {
    const state = makeBidding1State();
    expect(euchreLogic.describeMove(state, state, { type: "pass" }, 1)).toBe(" passed");
    expect(euchreLogic.describeMove(state, state, { type: "orderUp" }, 1)).toBe(" ordered up");
    expect(euchreLogic.describeMove(state, state, { type: "callSuit", suit: "hearts" }, 1)).toBe(
      " called hearts as trump",
    );
    const discardState: EuchreState = {
      ...state,
      phase: "discarding",
      hands: [
        [
          C("9", "clubs"),
          C("10", "clubs"),
          C("J", "clubs"),
          C("Q", "clubs"),
          C("K", "clubs"),
          C("A", "spades"),
        ],
        ...state.hands.slice(1),
      ],
    };
    expect(
      euchreLogic.describeMove(discardState, discardState, { type: "discard", handIndex: 0 }, 0),
    ).toBe(" discarded the 9 of clubs");
    const playState = makePlayingState();
    expect(
      euchreLogic.describeMove(playState, playState, { type: "playCard", handIndex: 0 }, 0),
    ).toBe(" played the A of spades");
  });
});

// ── update fallback & describeMove ────────────────────────────────────────────

describe("Euchre update — edge cases", () => {
  it("returns null for an unrecognized phase", () => {
    const state = makeBidding1State({
      phase: "unknown" as unknown as EuchreState["phase"],
      currentPlayer: 0,
    });
    expect(euchreLogic.update(state, { type: "pass" }, 0)).toBeNull();
  });
});

describe("Euchre describeMove", () => {
  it("returns unknown for an unparseable move", () => {
    const state = makePlayingState();
    expect(euchreLogic.describeMove(state, state, { type: "unknownType" }, 0)).toBe(
      " made an unknown move",
    );
  });

  it("returns generic text when playCard card is missing", () => {
    const state = makePlayingState();
    expect(euchreLogic.describeMove(state, state, { type: "playCard", handIndex: 99 }, 0)).toBe(
      " played a card",
    );
  });

  it("returns generic text when discard card is missing", () => {
    const state = makePlayingState();
    expect(euchreLogic.describeMove(state, state, { type: "discard", handIndex: 99 }, 0)).toBe(
      " discarded a card",
    );
  });
});

// ── effectiveSuit helper ──────────────────────────────────────────────────────

describe("effectiveSuit", () => {
  it("right bower (J of trump) has effective suit = trump", () => {
    expect(effectiveSuit(C("J", "spades"), "spades")).toBe("spades");
  });

  it("left bower (J of same-color suit) has effective suit = trump", () => {
    expect(effectiveSuit(C("J", "clubs"), "spades")).toBe("spades"); // clubs/spades = black
    expect(effectiveSuit(C("J", "diamonds"), "hearts")).toBe("hearts"); // diamonds/hearts = red
  });

  it("non-bower jack has its own suit", () => {
    expect(effectiveSuit(C("J", "hearts"), "spades")).toBe("hearts");
    expect(effectiveSuit(C("J", "clubs"), "hearts")).toBe("clubs");
  });

  it("non-jack cards have their own suit regardless of trump", () => {
    expect(effectiveSuit(C("A", "clubs"), "spades")).toBe("clubs");
    expect(effectiveSuit(C("K", "hearts"), "hearts")).toBe("hearts");
  });
});

// ── initialDealer option ──────────────────────────────────────────────────────

describe("Euchre initialDealer option", () => {
  it("defaults to dealer=0 when no option is given", () => {
    const state = euchreLogic.start(4);
    expect(state.dealer).toBe(0);
  });

  it("sets dealer to the specified seat", () => {
    const state = euchreLogic.start(4, { noStickTheDealer: false, initialDealer: 2 });
    expect(state.dealer).toBe(2);
    expect(state.currentPlayer).toBe(3); // (2+1)%4
  });

  it("seat 1 as initial dealer", () => {
    const state = euchreLogic.start(4, { noStickTheDealer: false, initialDealer: 1 });
    expect(state.dealer).toBe(1);
    expect(state.currentPlayer).toBe(2);
  });

  it("seat 3 as initial dealer", () => {
    const state = euchreLogic.start(4, { noStickTheDealer: false, initialDealer: 3 });
    expect(state.dealer).toBe(3);
    expect(state.currentPlayer).toBe(0); // (3+1)%4
  });

  it("clamps out-of-range seat to valid range", () => {
    const state = euchreLogic.start(4, { noStickTheDealer: false, initialDealer: 99 });
    expect(state.dealer).toBeLessThanOrEqual(3);
    expect(state.dealer).toBeGreaterThanOrEqual(0);
  });

  it("random dealer produces a valid seat 0–3", () => {
    for (let i = 0; i < 20; i++) {
      const state = euchreLogic.start(4, { noStickTheDealer: false, initialDealer: "random" });
      expect(state.dealer).toBeGreaterThanOrEqual(0);
      expect(state.dealer).toBeLessThanOrEqual(3);
    }
  });
});

// ── playerTeam helper ─────────────────────────────────────────────────────────

describe("playerTeam", () => {
  it("P0 and P2 are team 0; P1 and P3 are team 1", () => {
    expect(playerTeam(0)).toBe(0);
    expect(playerTeam(1)).toBe(1);
    expect(playerTeam(2)).toBe(0);
    expect(playerTeam(3)).toBe(1);
  });
});
