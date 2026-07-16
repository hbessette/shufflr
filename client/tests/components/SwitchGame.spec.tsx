import { fireEvent, render, screen } from "@testing-library/react";
import type { SafeUserInfo, SwitchView } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import SwitchGame from "../../src/games/SwitchGame.tsx";

const p0: SafeUserInfo = { username: "u0", display: "Alpha", createdAt: new Date() };
const p1: SafeUserInfo = { username: "u1", display: "Beta", createdAt: new Date() };

describe("SwitchGame", () => {
  it("plays a non-Ace card via makeMove", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [
        { suit: "hearts", rank: "7" },
        { suit: "spades", rank: "K" },
      ],
      handCounts: [2, 6],
      discardTop: { suit: "hearts", rank: "K" },
      drawPileCount: 20,
      currentPlayer: 0,
      activeSuit: "hearts",
      direction: 1,
      pendingDraw: null,
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("switch-game")).not.toBeNull();
    expect(screen.getByTestId("direction").textContent?.includes("clockwise")).toBe(true);
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({ type: "playCard", handIndex: 0 });
  });

  it("shows spectator view when userPlayerIndex < 0", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [],
      handCounts: [3, 5],
      discardTop: { suit: "hearts", rank: "K" },
      drawPileCount: 20,
      currentPlayer: 0,
      activeSuit: "hearts",
      direction: 1,
      pendingDraw: null,
      winner: null,
      myIndex: -1,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={-1} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Join this game to play Switch.")).not.toBeNull();
  });

  it("draws a card via the draw pile button", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [{ suit: "hearts", rank: "3" }],
      handCounts: [1, 5],
      discardTop: { suit: "clubs", rank: "K" },
      drawPileCount: 20,
      currentPlayer: 0,
      activeSuit: "clubs",
      direction: 1,
      pendingDraw: null,
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("draw-pile"));
    expect(makeMove).toHaveBeenCalledWith({ type: "draw" });
  });

  it("cancels ace suit picker", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [
        { suit: "clubs", rank: "A" },
        { suit: "hearts", rank: "7" },
      ],
      handCounts: [2, 4],
      discardTop: { suit: "diamonds", rank: "3" },
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "diamonds",
      direction: 1,
      pendingDraw: null,
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("ace-suit-picker")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByTestId("ace-suit-picker")).toBeNull();
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("displays pending draw2 info", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [{ suit: "hearts", rank: "7" }],
      handCounts: [1, 5],
      discardTop: { suit: "clubs", rank: "2" },
      drawPileCount: 20,
      currentPlayer: 0,
      activeSuit: "clubs",
      direction: 1,
      pendingDraw: { count: 2, type: "draw2" },
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("pending-draw").textContent).toContain("Draw 2 (stack 2s)");
  });

  it("displays pending blackJack info", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [{ suit: "hearts", rank: "7" }],
      handCounts: [1, 5],
      discardTop: { suit: "spades", rank: "J" },
      drawPileCount: 20,
      currentPlayer: 0,
      activeSuit: "spades",
      direction: -1,
      pendingDraw: { count: 5, type: "blackJack" },
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("pending-draw").textContent).toContain(
      "Black Jack — draw 5 or counter",
    );
    expect(screen.getByTestId("direction").textContent).toContain("counter-clockwise");
  });

  it("does not show controls when game is won", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [],
      handCounts: [0, 5],
      discardTop: { suit: "clubs", rank: "3" },
      drawPileCount: 20,
      currentPlayer: 0,
      activeSuit: "clubs",
      direction: 1,
      pendingDraw: null,
      winner: 0,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("winner-banner").textContent).toContain("You won!");
  });

  it("opens suit picker when playing an Ace", () => {
    const makeMove = vi.fn();
    const view: SwitchView = {
      myHand: [{ suit: "clubs", rank: "A" }],
      handCounts: [1, 4],
      discardTop: { suit: "diamonds", rank: "3" },
      drawPileCount: 10,
      currentPlayer: 0,
      activeSuit: "diamonds",
      direction: -1,
      pendingDraw: null,
      winner: null,
      myIndex: 0,
    };

    render(
      <MemoryRouter>
        <SwitchGame view={view} players={[p0, p1]} userPlayerIndex={0} makeMove={makeMove} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(screen.getByTestId("ace-suit-picker")).not.toBeNull();
    fireEvent.click(screen.getByTestId("ace-suit-hearts"));
    expect(makeMove).toHaveBeenCalledExactlyOnceWith({
      type: "playCard",
      handIndex: 0,
      declaredSuit: "hearts",
    });
  });
});
