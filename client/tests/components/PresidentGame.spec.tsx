import { fireEvent, render, screen } from "@testing-library/react";
import type { PresidentView, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import PresidentGame from "../../src/games/PresidentGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };
const p2: SafeUserInfo = { username: "u2", display: "Gamma", createdAt: new Date() };

describe("PresidentGame", () => {
  it("submits requestCard during requesting trade step", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "K" },
        { suit: "spades", rank: "3" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: "presidentRequesting",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("request-rank-J"));
    expect(makeMove).toHaveBeenCalledWith({ type: "requestCard", rank: "J" });
  });

  it("submits playCards with selected indices", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "5" },
        { suit: "spades", rank: "5" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [3, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    fireEvent.click(screen.getByTestId("hand-card-1"));
    fireEvent.click(screen.getByTestId("play-selected"));

    expect(makeMove).toHaveBeenCalledWith({ type: "playCards", handIndices: [0, 1] });
  });

  it("only highlights 3 of clubs on mandatory opening play", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "spades", rank: "3" },
        { suit: "clubs", rank: "3" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [3, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: true,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("hand-card-0").className.includes("validCard")).toBe(false);
    expect(screen.getByTestId("hand-card-1").className.includes("validCard")).toBe(true);
    expect(screen.getByTestId("hand-card-2").className.includes("validCard")).toBe(false);
  });

  it("shows spectator view when userPlayerIndex < 0", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [],
      handCounts: [3, 2, 2],
      myIndex: -1,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame
          view={view}
          players={[p0, p1, p2]}
          userPlayerIndex={-1}
          makeMove={makeMove}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Join this game to play President.")).not.toBeNull();
  });

  it("shows finished state with no known winner (roles null)", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [],
      handCounts: [0, 0, 0],
      myIndex: 0,
      roles: null,
      phase: "finished",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [1, 2, 0],
      round: 2,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain("Game over!");
  });

  it("displays trick info with default trickSize fallback", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "K" },
        { suit: "hearts", rank: "5" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: "7",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Play 1 card(s) higher than 7, or pass",
    );
  });

  it("shows finished state with winner", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [],
      handCounts: [0, 0, 0],
      myIndex: 0,
      roles: ["toilet", "president", "middler"],
      phase: "finished",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [1, 2, 0],
      round: 2,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("winner-banner").textContent).toContain("Beta won!");
    expect(screen.getByTestId("president-controls").textContent).toContain("Game over!");
  });

  it("shows returning trade step for president and submits returnCard", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "K" },
        { suit: "spades", rank: "3" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: "presidentReturning",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Select a card from your hand to give back to the Toilet",
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    fireEvent.click(screen.getByTestId("return-selected"));
    expect(makeMove).toHaveBeenCalledWith({ type: "returnCard", handIndex: 0 });
  });

  it("shows VP requesting trade step label for another player", () => {
    const makeMove = vi.fn();
    const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 2, 2, 2],
      myIndex: 0,
      roles: ["toilet", "vicePresident", "viceToilet", "president"],
      phase: "trading",
      tradeStep: "vpRequesting",
      currentPlayer: 1,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 1, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame
          view={view}
          players={[p0, p1, p2, p3]}
          userPlayerIndex={0}
          makeMove={makeMove}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Beta (VP) is requesting a card from Gamma",
    );
  });

  it("shows VP returning trade step for self", () => {
    const makeMove = vi.fn();
    const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "5" },
        { suit: "hearts", rank: "7" },
      ],
      handCounts: [2, 2, 2, 2],
      myIndex: 1,
      roles: ["toilet", "vicePresident", "viceToilet", "president"],
      phase: "trading",
      tradeStep: "vpReturning",
      currentPlayer: 1,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 1, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame
          view={view}
          players={[p0, p1, p2, p3]}
          userPlayerIndex={1}
          makeMove={makeMove}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Select a card from your hand to give back to the Vice Toilet",
    );
  });

  it("validates selection playability against trick rank and count", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "5" },
        { suit: "hearts", rank: "5" },
        { suit: "spades", rank: "K" },
      ],
      handCounts: [3, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: 2,
      trickTopRank: "7",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    // Select the pair of 5s (rank 5 < 7, same count=2 → not playable)
    fireEvent.click(screen.getByTestId("hand-card-0"));
    fireEvent.click(screen.getByTestId("hand-card-1"));
    const playBtn: HTMLButtonElement = screen.getByTestId("play-selected");
    expect(playBtn.disabled).toBe(true);
  });

  it("clears selection with clear button during playing", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "5" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("hand-card-0").className).toContain("handCardSelected");
    fireEvent.click(screen.getByTestId("clear-selected"));
    expect(screen.getByTestId("hand-card-0").className).not.toContain("handCardSelected");
  });

  it("shows player finished message and empty hand message", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [],
      handCounts: [0, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 1,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [0],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "You finished! Waiting for the round to end...",
    );
  });

  it("allows a 2 bomb when trailing in trick count", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "2" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: 2,
      trickTopRank: "A",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    // 2 should be playable even against a pair of Aces
    expect(screen.getByTestId("hand-card-0").className).toContain("validCard");
    fireEvent.click(screen.getByTestId("hand-card-0"));
    const playBtn: HTMLButtonElement = screen.getByTestId("play-selected");
    expect(playBtn.disabled).toBe(false);
  });

  it("submits pass when pass button is clicked", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "5" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: 1,
      trickTopRank: "A",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("pass-turn"));
    expect(makeMove).toHaveBeenCalledWith({ type: "pass" });
  });

  it("enables play button for a valid higher-rank same-count selection", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "K" },
        { suit: "hearts", rank: "K" },
        { suit: "spades", rank: "3" },
      ],
      handCounts: [3, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: 2,
      trickTopRank: "7",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    // Select pair of Ks (rank K > 7, same count=2 → playable)
    fireEvent.click(screen.getByTestId("hand-card-0"));
    fireEvent.click(screen.getByTestId("hand-card-1"));
    const playBtn: HTMLButtonElement = screen.getByTestId("play-selected");
    expect(playBtn.disabled).toBe(false);

    fireEvent.click(playBtn);
    expect(makeMove).toHaveBeenCalledWith({ type: "playCards", handIndices: [0, 1] });
  });

  it("disables card interaction when it is not my turn during playing", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "K" },
        { suit: "hearts", rank: "5" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 1,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    const card = screen.getByTestId("hand-card-0");
    expect(card.getAttribute("title")).toBe("Not selectable right now");
    fireEvent.click(card);
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("rejects mixed-rank selection as unplayable", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "5" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    // Select two cards of different ranks → not playable
    fireEvent.click(screen.getByTestId("hand-card-0"));
    fireEvent.click(screen.getByTestId("hand-card-1"));
    const playBtn: HTMLButtonElement = screen.getByTestId("play-selected");
    expect(playBtn.disabled).toBe(true);
  });

  it("shows 'opening play' status and unselecting a card works", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "3" },
        { suit: "hearts", rank: "K" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: true,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Opening play: must play the 3 of clubs",
    );
    // Select then unselect
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("hand-card-0").className).toContain("handCardSelected");
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("hand-card-0").className).not.toContain("handCardSelected");
  });

  it("highlights cards with count > trick size as playable", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "7" },
        { suit: "hearts", rank: "7" },
        { suit: "spades", rank: "7" },
        { suit: "diamonds", rank: "3" },
      ],
      handCounts: [4, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: 2,
      trickTopRank: "K",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    // 7s have count=3 > needed=2, so they should be playable even though rank < K
    expect(screen.getByTestId("hand-card-0").className).toContain("validCard");
    expect(screen.getByTestId("hand-card-1").className).toContain("validCard");
    expect(screen.getByTestId("hand-card-2").className).toContain("validCard");
    expect(screen.getByTestId("hand-card-3").className).not.toContain("validCard");
  });

  it("clears selection during trading return phase", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [
        { suit: "clubs", rank: "K" },
        { suit: "spades", rank: "3" },
      ],
      handCounts: [2, 2, 2],
      myIndex: 0,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: "presidentReturning",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("hand-card-0").className).toContain("handCardSelected");
    fireEvent.click(screen.getByTestId("clear-selected"));
    expect(screen.getByTestId("hand-card-0").className).not.toContain("handCardSelected");
  });

  it("shows presidentRequesting label for self", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "K" }],
      handCounts: [1, 2, 2],
      myIndex: 0,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: "presidentRequesting",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "You're the President — pick a card rank to request from Gamma",
    );
  });

  it("falls back to 'Toilet' when roles is null during presidentRequesting", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "K" }],
      handCounts: [1, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "trading",
      tradeStep: "presidentRequesting",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "You're the President — pick a card rank to request from Toilet",
    );
  });

  it("shows presidentReturning label for another player", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 2, 2],
      myIndex: 1,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: "presidentReturning",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={1} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Alpha is choosing a card to return",
    );
  });

  it("shows vpRequesting label for self", () => {
    const makeMove = vi.fn();
    const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 1, 2, 2],
      myIndex: 1,
      roles: ["toilet", "vicePresident", "viceToilet", "president"],
      phase: "trading",
      tradeStep: "vpRequesting",
      currentPlayer: 1,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 1, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame
          view={view}
          players={[p0, p1, p2, p3]}
          userPlayerIndex={1}
          makeMove={makeMove}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "You're the Vice President — pick a card rank to request from Gamma",
    );
  });

  it("shows default trading label when tradeStep is null", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 2, 2],
      myIndex: 0,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Trading in progress...",
    );
  });

  it("shows presidentRequesting label for another player", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 2, 2],
      myIndex: 1,
      roles: ["president", "middler", "toilet"],
      phase: "trading",
      tradeStep: "presidentRequesting",
      currentPlayer: 0,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={1} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Alpha (President) is requesting a card from Gamma",
    );
  });

  it("shows vpReturning label for another player", () => {
    const makeMove = vi.fn();
    const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 1, 2, 2],
      myIndex: 0,
      roles: ["toilet", "vicePresident", "viceToilet", "president"],
      phase: "trading",
      tradeStep: "vpReturning",
      currentPlayer: 1,
      trickSize: null,
      trickTopRank: null,
      passedThisTrick: [false, false, false, false],
      lastPlayedBy: null,
      finishOrder: [],
      round: 1,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 1, vp: 0 },
    };

    render(
      <MemoryRouter>
        <PresidentGame
          view={view}
          players={[p0, p1, p2, p3]}
          userPlayerIndex={0}
          makeMove={makeMove}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("president-controls").textContent).toContain(
      "Beta is choosing a card to return",
    );
  });

  it("renders discard rank from trickTopRank and disables pass when leading", () => {
    const makeMove = vi.fn();
    const view: PresidentView = {
      myHand: [{ suit: "clubs", rank: "5" }],
      handCounts: [1, 2, 2],
      myIndex: 0,
      roles: null,
      phase: "playing",
      tradeStep: null,
      currentPlayer: 0,
      trickSize: 1,
      trickTopRank: "Q",
      passedThisTrick: [false, false, false],
      lastPlayedBy: 1,
      finishOrder: [],
      round: 0,
      totalRounds: 3,
      mustLeadThreeOfClubs: false,
      options: { twoAsLastCardIsToilet: false, doubleTrade: false },
      completedTrades: { president: 0, vp: 0 },
    };

    const { rerender } = render(
      <MemoryRouter>
        <PresidentGame view={view} players={[p0, p1, p2]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("discard-pile").textContent).toContain("Q");
    const passBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Pass" });
    expect(passBtn).toBeDefined();
    expect(passBtn.disabled).toBe(false);

    rerender(
      <MemoryRouter>
        <PresidentGame
          view={{ ...view, trickTopRank: null, trickSize: null, lastPlayedBy: null }}
          players={[p0, p1, p2]}
          userPlayerIndex={0}
          makeMove={makeMove}
        />
      </MemoryRouter>,
    );
    const passBtnAfterLead = screen.getByRole<HTMLButtonElement>("button", { name: "Pass" });
    expect(passBtnAfterLead.disabled).toBe(true);
  });
});
