import { fireEvent, render, screen } from "@testing-library/react";
import type { CrazyEightsView, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import CrazyEightsGame from "../../src/games/CrazyEightsGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };

describe("CrazyEightsGame", () => {
  it("plays a non-8 card via makeMove", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [
        { suit: "hearts", rank: "7" },
        { suit: "spades", rank: "K" },
      ],
      handCounts: [2, 5],
      discardTop: { suit: "diamonds", rank: "7" },
      drawPileCount: 12,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("crazy-eights-game")).not.toBeNull();
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "playCard", handIndex: 0 });
  });

  it("shows spectator view when userPlayerIndex < 0", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [],
      handCounts: [3, 5],
      discardTop: { suit: "diamonds", rank: "7" },
      drawPileCount: 12,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: null,
      myIndex: -1,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={-1} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Join this game to play Crazy Eights.")).not.toBeNull();
  });

  it("draws a card via the draw pile button", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [{ suit: "spades", rank: "3" }],
      handCounts: [1, 5],
      discardTop: { suit: "diamonds", rank: "7" },
      drawPileCount: 12,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("draw-pile"));
    expect(makeMove).toHaveBeenCalledWith({ type: "draw" });
  });

  it("shows winner banner when game is won", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [],
      handCounts: [0, 3],
      discardTop: { suit: "diamonds", rank: "7" },
      drawPileCount: 12,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: 0,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("winner-banner").textContent).toContain("You won!");
  });

  it("renders without interaction when it is not my turn", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [
        { suit: "hearts", rank: "7" },
        { suit: "spades", rank: "K" },
      ],
      handCounts: [2, 5],
      discardTop: { suit: "diamonds", rank: "7" },
      drawPileCount: 12,
      currentPlayer: 1,
      activeSuit: "diamonds",
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("crazy-eights-game")).not.toBeNull();
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("cancels suit picker when Cancel is clicked", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [
        { suit: "hearts", rank: "8" },
        { suit: "clubs", rank: "3" },
      ],
      handCounts: [2, 4],
      discardTop: { suit: "diamonds", rank: "3" },
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("suit-picker")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByTestId("suit-picker")).toBeNull();
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("opens suit picker when playing an 8", () => {
    const makeMove = vi.fn();
    const view: CrazyEightsView = {
      myHand: [{ suit: "hearts", rank: "8" }],
      handCounts: [1, 4],
      discardTop: { suit: "diamonds", rank: "3" },
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "diamonds",
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <CrazyEightsGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("suit-picker")).not.toBeNull();
    fireEvent.click(screen.getByTestId("suit-clubs"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({
      type: "playCard",
      handIndex: 0,
      declaredSuit: "clubs",
    });
  });
});
