import { fireEvent, render, screen } from "@testing-library/react";
import type { PinochleView, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import PinochleGame from "../../src/games/PinochleGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };
const p2: SafeUserInfo = { username: "u2", display: "Gamma", createdAt: new Date() };
const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
const PLAYERS = [p0, p1, p2, p3];

const baseView: PinochleView = {
  phase: "bidding",
  myHand: [
    { suit: "spades", rank: "A" },
    { suit: "hearts", rank: "K" },
    { suit: "clubs", rank: "Q" },
    { suit: "diamonds", rank: "J" },
  ],
  handCounts: [12, 12, 12, 12],
  myIndex: 0,
  scores: [0, 0],
  dealer: 3,
  currentPlayer: 0,
  currentHighBid: 19,
  highBidder: null,
  hasPassed: [false, false, false, false],
  trumpSuit: null,
  meldByPlayer: [0, 0, 0, 0],
  trickLeader: 0,
  currentTrick: [null, null, null, null],
  ledSuit: null,
  tricksWon: [0, 0, 0, 0],
  countersWon: [0, 0],
};

describe("PinochleGame", () => {
  it("renders the game shell", () => {
    render(
      <MemoryRouter>
        <PinochleGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("pinochle-game")).not.toBeNull();
  });

  it("shows spectator message when userPlayerIndex < 0", () => {
    render(
      <MemoryRouter>
        <PinochleGame view={baseView} players={PLAYERS} userPlayerIndex={-1} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Join this game to play Pinochle.")).not.toBeNull();
  });

  it("calls makeMove bid when bid button is clicked", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <PinochleGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("bid-button"));
    expect(makeMove).toHaveBeenCalledOnce();
    expect(makeMove.mock.calls[0][0]).toMatchObject({ type: "bid" });
  });

  it("calls makeMove pass when pass button is clicked in bidding phase", () => {
    const makeMove = vi.fn();
    // Need more than 1 non-passed player for pass to appear
    const view: PinochleView = { ...baseView, hasPassed: [false, false, false, false] };
    render(
      <MemoryRouter>
        <PinochleGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("pass-button"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "pass" });
  });

  it("does not show bid controls when it is not my turn", () => {
    const view: PinochleView = { ...baseView, currentPlayer: 1 };
    render(
      <MemoryRouter>
        <PinochleGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("bid-button")).toBeNull();
  });

  it("calls makeMove declareTrump when a suit is chosen", () => {
    const makeMove = vi.fn();
    const view: PinochleView = {
      ...baseView,
      phase: "declareTrump",
      highBidder: 0,
      currentHighBid: 20,
      currentPlayer: 0,
    };
    render(
      <MemoryRouter>
        <PinochleGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("declare-trump-hearts"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "declareTrump", suit: "hearts" });
  });

  it("calls makeMove playCard when a card is clicked in playing phase", () => {
    const makeMove = vi.fn();
    const view: PinochleView = {
      ...baseView,
      phase: "playing",
      trumpSuit: "spades",
      ledSuit: null,
      currentPlayer: 0,
    };
    render(
      <MemoryRouter>
        <PinochleGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "playCard", handIndex: 0 });
  });

  it("does not call makeMove when clicking a card and it is not my turn", () => {
    const makeMove = vi.fn();
    const view: PinochleView = {
      ...baseView,
      phase: "playing",
      trumpSuit: "spades",
      currentPlayer: 2,
    };
    render(
      <MemoryRouter>
        <PinochleGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("shows the scoreboard", () => {
    render(
      <MemoryRouter>
        <PinochleGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("pinochle-scoreboard")).not.toBeNull();
  });

  it("shows winner banner when phase is finished and my team won", () => {
    const view: PinochleView = {
      ...baseView,
      phase: "finished",
      scores: [200, 50],
    };
    render(
      <MemoryRouter>
        <PinochleGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("winner-banner")).not.toBeNull();
  });
});
