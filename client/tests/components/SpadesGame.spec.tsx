import { fireEvent, render, screen } from "@testing-library/react";
import type { SpadesView, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import SpadesGame from "../../src/games/SpadesGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };
const p2: SafeUserInfo = { username: "u2", display: "Gamma", createdAt: new Date() };
const p3: SafeUserInfo = { username: "u3", display: "Delta", createdAt: new Date() };
const PLAYERS = [p0, p1, p2, p3];

const baseView: SpadesView = {
  phase: "bidding",
  myHand: [
    { suit: "hearts", rank: "A" },
    { suit: "diamonds", rank: "K" },
    { suit: "clubs", rank: "Q" },
  ],
  handCounts: [13, 13, 13, 13],
  myIndex: 0,
  scores: [0, 0],
  bags: [0, 0],
  dealer: 3,
  currentPlayer: 0,
  bids: [null, null, null, null],
  trickLeader: 0,
  currentTrick: [null, null, null, null],
  ledSuit: null,
  tricksWon: [0, 0, 0, 0],
  spadesBroken: false,
};

describe("SpadesGame", () => {
  it("renders the game shell", () => {
    render(
      <MemoryRouter>
        <SpadesGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("spades-game")).not.toBeNull();
  });

  it("shows spectator message when userPlayerIndex < 0", () => {
    render(
      <MemoryRouter>
        <SpadesGame view={baseView} players={PLAYERS} userPlayerIndex={-1} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Join this game to play Spades.")).not.toBeNull();
  });

  it("calls makeMove bid when bid is submitted", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <SpadesGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("bid-submit"));
    expect(makeMove).toHaveBeenCalledOnce();
    expect(makeMove.mock.calls[0][0]).toMatchObject({ type: "bid" });
  });

  it("changes bid amount via select", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <SpadesGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    const select = screen.getByTestId("bid-select");
    fireEvent.change(select, { target: { value: "5" } });
    fireEvent.click(screen.getByTestId("bid-submit"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "bid", amount: 5 });
  });

  it("bids Nil (0) when 0 is selected", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <SpadesGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    const select = screen.getByTestId("bid-select");
    fireEvent.change(select, { target: { value: "0" } });
    fireEvent.click(screen.getByTestId("bid-submit"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "bid", amount: 0 });
  });

  it("does not show bid controls when it is not my turn", () => {
    const view: SpadesView = { ...baseView, currentPlayer: 2 };
    render(
      <MemoryRouter>
        <SpadesGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("bid-select")).toBeNull();
    expect(screen.queryByTestId("bid-submit")).toBeNull();
  });

  it("calls makeMove playCard when a card is clicked in playing phase", () => {
    const makeMove = vi.fn();
    const view: SpadesView = {
      ...baseView,
      phase: "playing",
      bids: [3, 3, 3, 3],
      spadesBroken: true,
      currentPlayer: 0,
    };
    render(
      <MemoryRouter>
        <SpadesGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "playCard", handIndex: 0 });
  });

  it("does not call makeMove when clicking a card and it is not my turn in playing phase", () => {
    const makeMove = vi.fn();
    const view: SpadesView = {
      ...baseView,
      phase: "playing",
      bids: [3, 3, 3, 3],
      currentPlayer: 1,
    };
    render(
      <MemoryRouter>
        <SpadesGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("shows the scoreboard", () => {
    render(
      <MemoryRouter>
        <SpadesGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("spades-scoreboard")).not.toBeNull();
  });

  it("shows winner banner when phase is finished and my team won", () => {
    const view: SpadesView = {
      ...baseView,
      phase: "finished",
      scores: [200, 80],
      bids: [3, 3, 3, 3],
    };
    render(
      <MemoryRouter>
        <SpadesGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("winner-banner")).not.toBeNull();
  });

  it("shows tricks summary during playing phase", () => {
    const view: SpadesView = {
      ...baseView,
      phase: "playing",
      bids: [3, 2, 3, 2],
      tricksWon: [1, 0, 1, 0],
    };
    render(
      <MemoryRouter>
        <SpadesGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("spades-tricks-summary")).not.toBeNull();
  });
});
