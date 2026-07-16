import { describe, expect, it } from "vitest";
import { spadesLogic } from "../../src/games/spades.ts";
import type { SpadesState, PlayingCard } from "@shufflr/shared";

// ── Helpers ───────────────────────────────────────────────────────────────────

const C = (rank: PlayingCard["rank"], suit: PlayingCard["suit"] = "clubs"): PlayingCard => ({
  rank,
  suit,
});

/** Full 13-card hand, one per rank, for a given suit. */
function fullHand(suit: PlayingCard["suit"]): PlayingCard[] {
  const ranks: PlayingCard["rank"][] = [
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
    "A",
  ];
  return ranks.map((r) => C(r, suit));
}

/** Minimal bidding-phase state. dealer=0, currentPlayer=1 (first to bid). */
function makeBiddingState(overrides: Partial<SpadesState> = {}): SpadesState {
  return {
    phase: "bidding",
    hands: [fullHand("clubs"), fullHand("hearts"), fullHand("diamonds"), fullHand("spades")],
    scores: [0, 0],
    bags: [0, 0],
    dealer: 0,
    currentPlayer: 1,
    bids: [null, null, null, null],
    trickLeader: 1,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    spadesBroken: false,
    ...overrides,
  };
}

/** Playing-phase state where player 0 leads, each player has 2 clubs. */
function makePlayingState(overrides: Partial<SpadesState> = {}): SpadesState {
  return {
    phase: "playing",
    hands: [
      [C("A"), C("K")],
      [C("Q"), C("J")],
      [C("10"), C("9")],
      [C("8"), C("7")],
    ],
    scores: [0, 0],
    bags: [0, 0],
    dealer: 0,
    currentPlayer: 0,
    bids: [3, 3, 3, 3],
    trickLeader: 0,
    currentTrick: [null, null, null, null],
    ledSuit: null,
    tricksWon: [0, 0, 0, 0],
    spadesBroken: false,
    ...overrides,
  };
}

/**
 * 13th-trick state: 3 cards already in trick (all clubs), player 3 still to play.
 * tricksWon sums to 12 so one more completes the round.
 * Default: C("A") at index 0 → player 0 wins the last trick.
 */
function makeLastTrickState(overrides: Partial<SpadesState> = {}): SpadesState {
  return {
    phase: "playing",
    hands: [[], [], [], [C("4")]],
    scores: [0, 0],
    bags: [0, 0],
    dealer: 0,
    currentPlayer: 3,
    bids: [3, 3, 3, 3],
    trickLeader: 0,
    currentTrick: [C("A"), C("2"), C("3"), null],
    ledSuit: "clubs",
    tricksWon: [3, 3, 3, 3], // sum = 12
    spadesBroken: false,
    ...overrides,
  };
}

// ── start() ───────────────────────────────────────────────────────────────────

describe("spadesLogic.start()", () => {
  it("deals exactly 13 cards to each of 4 players", () => {
    const state = spadesLogic.start(4);
    expect(state.hands).toHaveLength(4);
    for (const hand of state.hands) {
      expect(hand).toHaveLength(13);
    }
  });

  it("starts in bidding phase with zeroed scores and bags", () => {
    const state = spadesLogic.start(4);
    expect(state.phase).toBe("bidding");
    expect(state.scores).toEqual([0, 0]);
    expect(state.bags).toEqual([0, 0]);
  });

  it("first player to bid is left of dealer (seat 1 when dealer=0)", () => {
    const state = spadesLogic.start(4);
    expect(state.dealer).toBe(0);
    expect(state.currentPlayer).toBe(1);
  });
});

// ── update() — top-level guards ───────────────────────────────────────────────

describe("spadesLogic.update() — top-level guards", () => {
  it("returns null when not the current player", () => {
    const state = makeBiddingState(); // currentPlayer = 1
    expect(spadesLogic.update(state, { type: "bid", amount: 3 }, 0)).toBeNull();
  });

  it("returns null when game is finished", () => {
    const state = makeBiddingState({ phase: "finished" });
    expect(spadesLogic.update(state, { type: "bid", amount: 3 }, 1)).toBeNull();
  });
});

// ── handleBidding ─────────────────────────────────────────────────────────────

describe("handleBidding", () => {
  it("returns null for an invalid (unparseable) payload", () => {
    const state = makeBiddingState();
    expect(spadesLogic.update(state, "not-a-move", 1)).toBeNull();
  });

  it("returns null when move type is not 'bid'", () => {
    const state = makeBiddingState();
    expect(spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 1)).toBeNull();
  });

  it("advances to next player when not all have bid", () => {
    const state = makeBiddingState(); // currentPlayer=1, bids=[null,null,null,null]
    const next = spadesLogic.update(state, { type: "bid", amount: 4 }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("bidding");
    expect(next!.bids[1]).toBe(4);
    expect(next!.currentPlayer).toBe(2);
  });

  it("transitions to playing phase when all players have bid", () => {
    const state = makeBiddingState({
      bids: [3, null, 3, 3],
      currentPlayer: 1,
    });
    const next = spadesLogic.update(state, { type: "bid", amount: 5 }, 1);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("playing");
    expect(next!.bids[1]).toBe(5);
    // First player after dealer(0) leads
    expect(next!.currentPlayer).toBe(1);
    expect(next!.trickLeader).toBe(1);
  });
});

// ── handlePlaying — invalid inputs ───────────────────────────────────────────

describe("handlePlaying — invalid inputs", () => {
  it("returns null for unparseable payload", () => {
    const state = makePlayingState();
    expect(spadesLogic.update(state, "garbage", 0)).toBeNull();
  });

  it("returns null when move type is not 'playCard'", () => {
    const state = makePlayingState();
    expect(spadesLogic.update(state, { type: "bid", amount: 3 }, 0)).toBeNull();
  });

  it("returns null when handIndex is out of range", () => {
    const state = makePlayingState();
    expect(spadesLogic.update(state, { type: "playCard", handIndex: 99 }, 0)).toBeNull();
  });

  it("returns null when leading spades while not broken and holding non-spades", () => {
    const state = makePlayingState({
      hands: [[C("A", "spades"), C("2")], [], [], []],
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: false,
    });
    // handIndex 0 = A of spades — illegal lead
    expect(spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 0)).toBeNull();
  });

  it("returns null when failing to follow the led suit", () => {
    const state = makePlayingState({
      // Player 0 has a club — must follow clubs
      hands: [[C("A"), C("A", "spades")], [], [], []],
      currentPlayer: 0,
      ledSuit: "clubs",
    });
    // handIndex 1 = A of spades — illegal when clubs available
    expect(spadesLogic.update(state, { type: "playCard", handIndex: 1 }, 0)).toBeNull();
  });
});

// ── handlePlaying — valid plays ───────────────────────────────────────────────

describe("handlePlaying — valid plays", () => {
  it("can play any card when unable to follow suit", () => {
    // Player 0 has only spades; led suit is clubs → any card valid
    const state = makePlayingState({
      hands: [[C("A", "spades"), C("K", "spades")], [], [], []],
      currentPlayer: 0,
      ledSuit: "clubs",
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
  });

  it("can lead spades when spadesBroken is true", () => {
    const state = makePlayingState({
      hands: [[C("A", "spades"), C("2")], [], [], []],
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: true,
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
  });

  it("can lead spades when it is the only suit in hand", () => {
    const state = makePlayingState({
      hands: [[C("A", "spades")], [], [], []],
      currentPlayer: 0,
      ledSuit: null,
      spadesBroken: false,
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
  });

  it("marks spadesBroken when a spade is played on a non-spade led trick", () => {
    // ledSuit = clubs; player has only spades → off-suit spade → breaks spades
    const state = makePlayingState({
      hands: [[], [C("A", "spades")], [], []],
      currentPlayer: 1,
      ledSuit: "clubs",
      spadesBroken: false,
      currentTrick: [C("2"), null, null, null],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 1);
    expect(next).not.toBeNull();
    expect(next!.spadesBroken).toBe(true);
  });

  it("advances currentPlayer for the first card of a trick (establishes ledSuit)", () => {
    const state = makePlayingState(); // player 0 leads, ledSuit=null
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 0);
    expect(next).not.toBeNull();
    expect(next!.ledSuit).toBe("clubs"); // A of clubs
    expect(next!.currentPlayer).toBe(1);
    expect(next!.currentTrick[0]).toEqual(C("A"));
  });

  it("resolves a completed trick (4 cards) and resets for next trick", () => {
    // 3 cards already played; player 3 completes
    const state = makePlayingState({
      hands: [[], [], [], [C("2")]],
      currentPlayer: 3,
      currentTrick: [C("A"), C("K"), C("Q"), null],
      trickLeader: 0,
      ledSuit: "clubs",
      tricksWon: [0, 0, 0, 0], // sum = 0, totalTricks after = 1 < 13
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    expect(next!.currentTrick).toEqual([null, null, null, null]);
    expect(next!.ledSuit).toBeNull();
    // Player 0 wins (Ace is highest club)
    expect(next!.tricksWon[0]).toBe(1);
    expect(next!.trickLeader).toBe(0);
    expect(next!.currentPlayer).toBe(0);
  });

  it("off-suit card (not spades, not led suit) cannot win the trick", () => {
    // ledSuit=hearts; player 1 already played 2 of diamonds (off-suit, strength=-1)
    const state = makePlayingState({
      hands: [[], [], [], [C("Q", "hearts")]],
      currentPlayer: 3,
      currentTrick: [C("K", "hearts"), C("2", "diamonds"), C("9", "hearts"), null],
      trickLeader: 0,
      ledSuit: "hearts",
      tricksWon: [0, 0, 0, 0],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // K hearts (11) beats Q hearts (10), 9 hearts (7), 2 diamonds (-1)
    expect(next!.trickLeader).toBe(0);
    expect(next!.tricksWon[0]).toBe(1);
  });

  it("spade trump beats led suit in trick resolution", () => {
    // Player 1 has a spade; ledSuit = clubs
    const state = makePlayingState({
      hands: [[], [], [], [C("2")]],
      currentPlayer: 3,
      currentTrick: [C("A"), C("2", "spades"), C("Q"), null],
      trickLeader: 0,
      ledSuit: "clubs",
      tricksWon: [0, 0, 0, 0],
      spadesBroken: true,
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // Player 1's 2 of spades beats player 0's A of clubs
    expect(next!.trickLeader).toBe(1);
  });
});

// ── scoreRound via last trick ─────────────────────────────────────────────────

describe("scoreRound — via 13th-trick completion", () => {
  /** Player 0 wins last trick (Ace of clubs), all normal bids. */
  it("normal scoring: makes bid with 1 overtrick (bags accumulate)", () => {
    // teams both bid 6; team0 takes 7, team1 takes 6
    // tricksWon=[3,3,3,3]+1 to player0 → [4,3,3,3]
    const state = makeLastTrickState({
      bids: [3, 3, 3, 3],
      tricksWon: [3, 3, 3, 3],
      currentTrick: [C("A"), C("2"), C("3"), null], // player 0 wins
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: bid=6, tricks=7, +61, bags[0]=1
    // team1: bid=6, tricks=6, +60
    expect(next!.scores[0]).toBe(61);
    expect(next!.scores[1]).toBe(60);
    expect(next!.bags[0]).toBe(1);
    expect(next!.bags[1]).toBe(0);
  });

  /** bidA=0 (player 0 nil success): takes 0 tricks. Player 1 wins last trick. */
  it("nil bid success for player 0 (pA nil) scores +100", () => {
    const state = makeLastTrickState({
      bids: [0, 3, 3, 3],
      tricksWon: [0, 4, 5, 3], // sum=12; player1 wins → [0,5,5,3]
      currentTrick: [C("2"), C("K"), C("3"), null], // player 1 wins
      hands: [[], [], [], [C("4")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: nilBonus=+100; bid=3 (pB only), tricks=5, overtricks=2 → +32
    expect(next!.scores[0]).toBe(132);
  });

  /** bidA=0 (player 0 nil failure): takes 1+ tricks. Player 0 wins last trick. */
  it("nil bid failure for player 0 (pA nil) scores -100", () => {
    const state = makeLastTrickState({
      bids: [0, 3, 3, 3],
      tricksWon: [1, 4, 4, 3], // sum=12; player0 wins → [2,4,4,3]
      currentTrick: [C("A"), C("2"), C("3"), null],
      hands: [[], [], [], [C("4")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: nilBonus=-100; bid=3, tricks=6, +33 → -67
    expect(next!.scores[0]).toBe(-67);
  });

  /** bidB=0 (player 2 nil success): teams use pA bid only. Player 1 wins last trick. */
  it("nil bid success for player 2 (pB nil) scores +100", () => {
    const state = makeLastTrickState({
      bids: [3, 3, 0, 3],
      tricksWon: [5, 4, 0, 3], // sum=12; player1 wins → [5,5,0,3]
      currentTrick: [C("2"), C("K"), C("3"), null],
      hands: [[], [], [], [C("4")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: nilBonus=+100; teamBid=3 (pA only), tricks=5, overtricks=2 → +132
    expect(next!.scores[0]).toBe(132);
  });

  /** bidB=0 (player 2 nil failure): player 2 wins last trick. */
  it("nil bid failure for player 2 (pB nil) scores -100", () => {
    const state = makeLastTrickState({
      bids: [3, 3, 0, 3],
      tricksWon: [4, 3, 1, 4], // sum=12; player2 wins → [4,3,2,4]
      currentTrick: [C("2"), C("3"), C("A"), null],
      hands: [[], [], [], [C("4")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: nilBonus=-100; teamBid=3, tricks=6, overtricks=3 → +33 → total=-67
    expect(next!.scores[0]).toBe(-67);
  });

  /** Both team-0 players bid nil; teamBid=0 so no bid-based scoring block runs. */
  it("teamBid=0 when both team members bid nil (no bid scoring applied)", () => {
    // player3 wins last trick
    const state = makeLastTrickState({
      bids: [0, 3, 0, 3],
      tricksWon: [0, 3, 0, 9], // sum=12; player3 wins → [0,3,0,10]
      currentTrick: [C("2"), C("3"), C("4"), null],
      hands: [[], [], [], [C("A")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: both nil, both take 0 tricks → +200; teamBid=0 → no bid scoring
    expect(next!.scores[0]).toBe(200);
    // game ends since team0 hit 200
    expect(next!.phase).toBe("finished");
  });

  /** Both team-1 players bid nil; at least one fails (player 1 wins trick). */
  it("nil bid for team-1 player (bids[1]=0) is evaluated correctly", () => {
    const state = makeLastTrickState({
      bids: [3, 0, 3, 3],
      tricksWon: [4, 0, 4, 4], // sum=12; player0 wins → [5,0,4,4]
      currentTrick: [C("A"), C("2"), C("3"), null],
      hands: [[], [], [], [C("4")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team1: bidA=0 (p1), tricksA=0 → nilBonus=+100; bidB=3, tricksB=4, teamTricks=4, overtricks=1 → +131
    expect(next!.scores[1]).toBe(131);
  });

  /** teamBid > 0 but fails (tricks < bid). */
  it("failing a bid deducts 10 × bid points", () => {
    // bids=5 per player → teamBid=10 per team; both teams get too few tricks
    const state = makeLastTrickState({
      bids: [5, 5, 5, 5],
      tricksWon: [2, 4, 2, 4], // sum=12; player3 wins → [2,4,2,5]
      currentTrick: [C("2"), C("3"), C("4"), null],
      hands: [[], [], [], [C("A")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // team0: bid=10, tricks=4, fails → -100
    // team1: bid=10, tricks=9, fails → -100
    expect(next!.scores[0]).toBe(-100);
    expect(next!.scores[1]).toBe(-100);
  });

  /** Bag penalty triggers when crossing 10 accumulated bags. */
  it("bag penalty deducts 100 points when bags cross a multiple of 10", () => {
    // bags[0]=9; team0 gains 1 overtrick → bags[0]=10 → penalty of 100
    const state = makeLastTrickState({
      bags: [9, 0],
      bids: [3, 3, 3, 3],
      tricksWon: [3, 3, 3, 3], // player0 wins → team0 tricks=7, bid=6, OT=1
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    expect(next!.bags[0]).toBe(10);
    // team0: +60 + 1 overtrick - 100 bag penalty = -39
    expect(next!.scores[0]).toBe(-39);
  });

  /** Game ends when one team reaches 200+ (other does not). */
  it("game ends when team0 reaches 200 and team1 does not", () => {
    const state = makeLastTrickState({
      scores: [190, 0],
      bids: [3, 3, 3, 3],
      tricksWon: [3, 3, 3, 3], // player0 wins → team0 +61 = 251
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("finished");
    expect(next!.scores[0]).toBeGreaterThanOrEqual(200);
  });

  /** Game ends when both teams exceed 200 but with different scores. */
  it("game ends when both teams exceed 200 with different final scores", () => {
    const state = makeLastTrickState({
      scores: [195, 190],
      bids: [3, 3, 3, 3],
      tricksWon: [3, 3, 3, 3], // player0 wins → team0=256, team1=250
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    expect(next!.phase).toBe("finished");
  });

  /** When both teams reach the exact same score ≥200, a new round starts instead of finishing. */
  it("continues with a new round when both teams tie at exactly 200+", () => {
    // Both teams fail bid=10 from 300 → both land at 200
    const state = makeLastTrickState({
      scores: [300, 300],
      bags: [0, 0],
      bids: [5, 5, 5, 5], // teamBid=10 each
      tricksWon: [2, 4, 2, 4], // sum=12; player3 wins → [2,4,2,5]
      currentTrick: [C("2"), C("3"), C("4"), null],
      hands: [[], [], [], [C("A")]],
    });
    const next = spadesLogic.update(state, { type: "playCard", handIndex: 0 }, 3);
    expect(next).not.toBeNull();
    // Both teams: bid=10, tricks=4 and 9 → both fail → -100 each → [200, 200]
    expect(next!.phase).toBe("bidding");
    expect(next!.scores[0]).toBe(200);
    expect(next!.scores[1]).toBe(200);
  });
});

// ── isDone() ──────────────────────────────────────────────────────────────────

describe("spadesLogic.isDone()", () => {
  it("returns true when phase is 'finished'", () => {
    const state = makeBiddingState({ phase: "finished" });
    expect(spadesLogic.isDone(state)).toBe(true);
  });

  it("returns false when phase is 'bidding'", () => {
    expect(spadesLogic.isDone(makeBiddingState())).toBe(false);
  });

  it("returns false when phase is 'playing'", () => {
    expect(spadesLogic.isDone(makePlayingState())).toBe(false);
  });
});

// ── viewAs() ─────────────────────────────────────────────────────────────────

describe("spadesLogic.viewAs()", () => {
  it("returns player's own hand for a valid playerIndex", () => {
    const state = makeBiddingState();
    const view = spadesLogic.viewAs(state, 0);
    expect(view.myHand).toEqual(state.hands[0]);
    expect(view.myIndex).toBe(0);
  });

  it("returns empty hand for a watcher (playerIndex < 0)", () => {
    const state = makeBiddingState();
    const view = spadesLogic.viewAs(state, -1);
    expect(view.myHand).toEqual([]);
    expect(view.myIndex).toBe(-1);
  });

  it("includes all shared fields in the view", () => {
    const state = makeBiddingState();
    const view = spadesLogic.viewAs(state, 1);
    expect(view.phase).toBe("bidding");
    expect(view.scores).toEqual([0, 0]);
    expect(view.bags).toEqual([0, 0]);
    expect(view.bids).toEqual([null, null, null, null]);
    expect(view.handCounts).toEqual([13, 13, 13, 13]);
    expect(view.spadesBroken).toBe(false);
  });
});

// ── tagView() ────────────────────────────────────────────────────────────────

describe("spadesLogic.tagView()", () => {
  it("wraps the view with type 'spades'", () => {
    const state = makeBiddingState();
    const view = spadesLogic.viewAs(state, 0);
    const tagged = spadesLogic.tagView(view);
    expect(tagged.type).toBe("spades");
    expect(tagged.view).toBe(view);
  });
});

// ── describeMove() ────────────────────────────────────────────────────────────

describe("spadesLogic.describeMove()", () => {
  const state = makeBiddingState();

  it("returns unknown-move string for an invalid payload", () => {
    expect(spadesLogic.describeMove(state, state, "garbage", 0)).toBe(" made an unknown move");
  });

  it("describes a nil bid", () => {
    expect(spadesLogic.describeMove(state, state, { type: "bid", amount: 0 }, 0)).toBe(" bid Nil");
  });

  it("describes a non-nil bid", () => {
    expect(spadesLogic.describeMove(state, state, { type: "bid", amount: 5 }, 0)).toBe(" bid 5");
  });

  it("describes a valid playCard move using the card from prev state", () => {
    // player 0's hand[0] = 2 of clubs (fullHand starts at "2")
    const ps = makePlayingState();
    const result = spadesLogic.describeMove(ps, ps, { type: "playCard", handIndex: 0 }, 0);
    expect(result).toBe(" played the A of clubs");
  });

  it("falls back to 'played a card' when handIndex is out of range", () => {
    const ps = makePlayingState();
    const result = spadesLogic.describeMove(ps, ps, { type: "playCard", handIndex: 99 }, 0);
    expect(result).toBe(" played a card");
  });
});
