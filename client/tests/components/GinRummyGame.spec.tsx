import { fireEvent, render, screen } from "@testing-library/react";
import type { GinRummyView, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import GinRummyGame from "../../src/games/GinRummyGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };
const PLAYERS = [p0, p1];

const baseView: GinRummyView = {
  phase: "draw",
  myHand: [
    { suit: "hearts", rank: "2" },
    { suit: "hearts", rank: "3" },
    { suit: "hearts", rank: "4" },
    { suit: "spades", rank: "K" },
    { suit: "diamonds", rank: "7" },
    { suit: "clubs", rank: "9" },
    { suit: "spades", rank: "J" },
    { suit: "diamonds", rank: "A" },
    { suit: "clubs", rank: "5" },
    { suit: "hearts", rank: "Q" },
  ],
  myMeldedHandIndices: [0, 1, 2],
  myDeadwoodValue: 45,
  knockableHandIndices: [],
  opponentHandCount: 10,
  drawPileCount: 31,
  discardTop: { suit: "spades", rank: "5" },
  currentPlayer: 0,
  myIndex: 0,
  scores: [0, 0],
  dealer: 0,
  drewFromDiscard: false,
  lastRoundResult: null,
};

describe("GinRummyGame", () => {
  it("renders the game shell", () => {
    render(
      <MemoryRouter>
        <GinRummyGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("ginrummy-game")).not.toBeNull();
  });

  it("shows spectator message when userPlayerIndex < 0", () => {
    render(
      <MemoryRouter>
        <GinRummyGame view={baseView} players={PLAYERS} userPlayerIndex={-1} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Join this game to play Gin Rummy.")).not.toBeNull();
  });

  it("calls makeMove drawStock when the draw pile is clicked", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <GinRummyGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("draw-pile"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "drawStock" });
  });

  it("calls makeMove drawDiscard when draw-discard button is clicked", () => {
    const makeMove = vi.fn();
    render(
      <MemoryRouter>
        <GinRummyGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("draw-discard"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "drawDiscard" });
  });

  it("does not show draw controls when it is not my turn", () => {
    const view: GinRummyView = { ...baseView, currentPlayer: 1 };
    render(
      <MemoryRouter>
        <GinRummyGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("draw-discard")).toBeNull();
  });

  it("selects a card and discards it in discard phase", () => {
    const makeMove = vi.fn();
    const view: GinRummyView = {
      ...baseView,
      phase: "discard",
      currentPlayer: 0,
      myDeadwoodValue: 45,
      knockableHandIndices: [],
    };
    render(
      <MemoryRouter>
        <GinRummyGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    const discardBtn = screen.getByTestId("discard-card");
    expect(discardBtn.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByTestId("hand-card-3"));
    expect(discardBtn.hasAttribute("disabled")).toBe(false);
    fireEvent.click(discardBtn);
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "discard", handIndex: 3 });
  });

  it("shows Knock button when selected card is in knockableHandIndices", () => {
    const makeMove = vi.fn();
    const view: GinRummyView = {
      ...baseView,
      phase: "discard",
      currentPlayer: 0,
      myDeadwoodValue: 8,
      knockableHandIndices: [3],
    };
    render(
      <MemoryRouter>
        <GinRummyGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    // Knock button only appears after selecting a knockable card
    expect(screen.queryByTestId("knock")).toBeNull();
    fireEvent.click(screen.getByTestId("hand-card-3"));
    expect(screen.getByTestId("knock")).not.toBeNull();
  });

  it("calls makeMove knock when Knock button is clicked", () => {
    const makeMove = vi.fn();
    const view: GinRummyView = {
      ...baseView,
      phase: "discard",
      currentPlayer: 0,
      myDeadwoodValue: 8,
      knockableHandIndices: [3],
    };
    render(
      <MemoryRouter>
        <GinRummyGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("hand-card-3"));
    fireEvent.click(screen.getByTestId("knock"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "knock", handIndex: 3 });
  });

  it("shows the scoreboard", () => {
    render(
      <MemoryRouter>
        <GinRummyGame view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("ginrummy-scoreboard")).not.toBeNull();
  });

  it("shows winner banner when phase is finished and I won", () => {
    const view: GinRummyView = {
      ...baseView,
      phase: "finished",
      scores: [100, 40],
      lastRoundResult: {
        knocker: 0,
        isGin: false,
        knockerMelds: [],
        knockerDeadwood: [],
        opponentMelds: [],
        opponentLayoffs: [],
        opponentDeadwood: [],
        knockerDeadwoodValue: 0,
        opponentDeadwoodValue: 10,
        pointsScored: 10,
        roundWinner: 0,
      },
    };
    render(
      <MemoryRouter>
        <GinRummyGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("winner-banner")).not.toBeNull();
  });

  it("shows round result when lastRoundResult is set", () => {
    const view: GinRummyView = {
      ...baseView,
      lastRoundResult: {
        knocker: 0,
        isGin: true,
        knockerMelds: [],
        knockerDeadwood: [],
        opponentMelds: [],
        opponentLayoffs: [],
        opponentDeadwood: [],
        knockerDeadwoodValue: 0,
        opponentDeadwoodValue: 20,
        pointsScored: 20,
        roundWinner: 0,
      },
    };
    render(
      <MemoryRouter>
        <GinRummyGame view={view} players={PLAYERS} userPlayerIndex={0} makeMove={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("ginrummy-round-result")).not.toBeNull();
    expect(screen.getByText("Gin!")).not.toBeNull();
  });
});
