import { fireEvent, render, screen } from "@testing-library/react";
import type { EuchreView, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import EuchreGame from "../../src/games/EuchreGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };
const p2: SafeUserInfo = { username: "u2", display: "Gamma", createdAt: new Date() };
const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
const PLAYERS = [p0, p1, p2, p3];

const baseView: EuchreView = {
  phase: "bidding1",
  myHand: [
    { suit: "hearts", rank: "J" },
    { suit: "spades", rank: "A" },
    { suit: "clubs", rank: "K" },
    { suit: "diamonds", rank: "10" },
    { suit: "hearts", rank: "9" },
  ],
  handCounts: [5, 5, 5, 5],
  myIndex: 0,
  scores: [0, 0],
  dealer: 3,
  currentPlayer: 0,
  upCard: { suit: "hearts", rank: "J" },
  trumpSuit: null,
  callerTeam: null,
  trickLeader: 0,
  currentTrick: [null, null, null, null],
  ledSuit: null,
  tricksWon: [0, 0],
  options: { noStickTheDealer: false },
};

describe("EuchreGame", () => {
  it("renders the game shell", () => {
    render(
      <MemoryRouter>
        <EuchreGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("euchre-game")).not.toBeNull();
  });

  it("shows spectator message when userPlayerIndex < 0", () => {
    render(
      <MemoryRouter>
        <EuchreGame view={baseView} players={PLAYERS} userPlayerIndex={-1} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Join this game to play Euchre.")).not.toBeNull();
  });

  it("calls makeMove orderUp when Order Up is clicked", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <EuchreGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("order-up"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "orderUp" });
  });

  it("calls makeMove pass when Pass is clicked in bidding1", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <EuchreGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("pass"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "pass" });
  });

  it("does not show Order Up / Pass when it is not my turn", () => {
    const view: EuchreView = { ...baseView, currentPlayer: 1 };
    render(
      <MemoryRouter>
        <EuchreGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("order-up")).toBeNull();
    expect(screen.queryByTestId("pass")).toBeNull();
  });

  it("calls makeMove callSuit when a suit is selected in bidding2", () => {
    const makeMove = vi.fn();
    const view: EuchreView = {
      ...baseView,
      phase: "bidding2",
      upCard: { suit: "hearts", rank: "J" },
      currentPlayer: 0,
    };
    render(
      <MemoryRouter>
        <EuchreGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("call-suit-spades"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "callSuit", suit: "spades" });
  });

  it("calls makeMove playCard when a valid card is clicked in playing phase", () => {
    const makeMove = vi.fn();
    const view: EuchreView = {
      ...baseView,
      phase: "playing",
      trumpSuit: "hearts",
      ledSuit: null,
      currentPlayer: 0,
    };
    render(
      <MemoryRouter>
        <EuchreGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "playCard", handIndex: 0 });
  });

  it("does not call makeMove when clicking a card and it is not my turn", () => {
    const makeMove = vi.fn();
    const view: EuchreView = {
      ...baseView,
      phase: "playing",
      trumpSuit: "hearts",
      currentPlayer: 1,
    };
    render(
      <MemoryRouter>
        <EuchreGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("shows the scoreboard", () => {
    render(
      <MemoryRouter>
        <EuchreGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("euchre-scoreboard")).not.toBeNull();
  });

  it("shows winner banner when phase is finished and my team won", () => {
    const view: EuchreView = {
      ...baseView,
      phase: "finished",
      scores: [10, 4],
    };
    render(
      <MemoryRouter>
        <EuchreGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("winner-banner")).not.toBeNull();
  });

  it("selects a card and confirms discard in discarding phase", () => {
    const makeMove = vi.fn();
    const view: EuchreView = {
      ...baseView,
      phase: "discarding",
      currentPlayer: 0,
      myHand: [
        { suit: "hearts", rank: "J" },
        { suit: "spades", rank: "A" },
        { suit: "clubs", rank: "K" },
        { suit: "diamonds", rank: "10" },
        { suit: "hearts", rank: "9" },
        { suit: "hearts", rank: "Q" },
      ],
    };
    render(
      <MemoryRouter>
        <EuchreGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    // Discard button should be disabled until a card is selected
    const discardBtn = screen.getByTestId("discard-selected");
    expect(discardBtn.hasAttribute("disabled")).toBe(true);
    // Select a card
    fireEvent.click(screen.getByTestId("hand-card-2"));
    expect(discardBtn.hasAttribute("disabled")).toBe(false);
    // Confirm discard
    fireEvent.click(discardBtn);
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "discard", handIndex: 2 });
  });
});
