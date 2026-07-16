import { fireEvent, render, screen } from "@testing-library/react";
import type { PlayingCard, SafeUserInfo } from "@shufflr/shared";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import CardTableGame from "../../src/games/CardTableGame.tsx";

function c(suit: PlayingCard["suit"], rank: PlayingCard["rank"]): PlayingCard {
  return { suit, rank };
}

const me: SafeUserInfo = {
  username: "me.user",
  display: "My Display Name",
  createdAt: new Date("2026-01-01"),
};
const p2: SafeUserInfo = {
  username: "other.one",
  display: "Other One With Long Name",
  createdAt: new Date("2026-01-01"),
};
const p3: SafeUserInfo = {
  username: "other.two",
  display: "Other Two",
  createdAt: new Date("2026-01-01"),
};

describe("CardTableGame", () => {
  it("hides opponents cards and shows my hand cards", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A"), c("spades", "10")]}
          handCountsByUsername={{ [me.username]: 2, [p2.username]: 5, [p3.username]: 3 }}
          drawPileCount={17}
          discardTop={c("clubs", "Q")}
          validPlayableHandIndices={[0]}
        />
      </MemoryRouter>,
    );

    const seatP2 = screen.getByTestId(`seat-${p2.username}`);
    const seatP3 = screen.getByTestId(`seat-${p3.username}`);
    expect(seatP2.querySelectorAll('[data-testid^="opponent-card-back"]')).toHaveLength(5);
    expect(seatP2.querySelector('[data-testid="opponent-hand-total"]')).toBeNull();
    expect(seatP3.querySelectorAll('[data-testid^="opponent-card-back"]')).toHaveLength(3);
    expect(
      screen
        .getByTestId(`seat-${me.username}`)
        .querySelector('[data-testid^="opponent-card-back"]'),
    ).toBeNull();
    expect(screen.getByTestId("hand-card-0")).not.toBeNull();
    expect(screen.getByTestId("hand-card-1")).not.toBeNull();
  });

  it("highlights valid cards; highlights deck whenever drawing is allowed", () => {
    const noopDraw = () => {};
    const noopPlay = () => {};
    const { rerender } = render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A"), c("spades", "10")]}
          handCountsByUsername={{ [me.username]: 2, [p2.username]: 5, [p3.username]: 3 }}
          drawPileCount={17}
          discardTop={c("clubs", "Q")}
          validPlayableHandIndices={[1]}
          onDrawCard={noopDraw}
          onPlayHandIndex={noopPlay}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("hand-card-1").className.includes("validCard")).toBe(true);
    expect(screen.getByTestId("draw-pile").className.includes("pileValid")).toBe(true);

    rerender(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A"), c("spades", "10")]}
          handCountsByUsername={{ [me.username]: 2, [p2.username]: 5, [p3.username]: 3 }}
          drawPileCount={17}
          discardTop={c("clubs", "Q")}
          validPlayableHandIndices={[]}
          onDrawCard={noopDraw}
          onPlayHandIndex={noopPlay}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("draw-pile").className.includes("pileValid")).toBe(true);
  });

  it("shows winner banner and uses 'You won!' when local player wins", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={p2.username}
          winnerUsername={me.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 5, [p3.username]: 3 }}
          drawPileCount={17}
          validPlayableHandIndices={[]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("winner-banner").textContent?.includes("You won!")).toBe(true);
  });

  it("links seat names to user profiles and caps long display names", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={p2.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 5, [p3.username]: 3 }}
          drawPileCount={17}
          validPlayableHandIndices={[]}
        />
      </MemoryRouter>,
    );

    const profileLinks = screen.getAllByRole("link");
    expect(
      profileLinks.some((link) => link.getAttribute("href") === `/profile/${p2.username}`),
    ).toBe(true);
    expect(profileLinks.some((link) => (link.textContent ?? "").endsWith("..."))).toBe(true);
  });

  it("calls callbacks when drawing and playing valid cards", () => {
    const onDraw = vi.fn();
    const onPlay = vi.fn();
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 5, [p3.username]: 3 }}
          drawPileCount={17}
          validPlayableHandIndices={[0]}
          onDrawCard={onDraw}
          onPlayHandIndex={onPlay}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("draw-pile"));
    fireEvent.click(screen.getByTestId("hand-card-0"));
    expect(onDraw).toHaveBeenCalledExactlyOnceWith();
    expect(onPlay).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("shows winner banner for another player who won", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, p3, me]}
          currentUser={me}
          currentTurnUsername={p2.username}
          winnerUsername={p2.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 0, [p3.username]: 3 }}
          drawPileCount={17}
          validPlayableHandIndices={[]}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByTestId("winner-banner").textContent?.includes("Other One With Long Name won!"),
    ).toBe(true);
  });

  it("shows empty hand message when provided", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, me]}
          currentUser={me}
          currentTurnUsername={p2.username}
          myHand={[]}
          handCountsByUsername={{ [me.username]: 0, [p2.username]: 5 }}
          drawPileCount={17}
          validPlayableHandIndices={[]}
          emptyHandMessage="You're done!"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("You're done!")).not.toBeNull();
  });

  it("shows discard badge when provided", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 5 }}
          drawPileCount={17}
          discardTop={c("clubs", "Q")}
          discardBadge="×2"
          validPlayableHandIndices={[]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("discard-pile").textContent).toContain("×2");
  });

  it("renders opponent empty hand (0 cards)", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 0 }}
          drawPileCount={17}
          validPlayableHandIndices={[]}
        />
      </MemoryRouter>,
    );

    const seatP2 = screen.getByTestId(`seat-${p2.username}`);
    expect(seatP2.querySelectorAll('[data-testid^="opponent-card-back"]')).toHaveLength(0);
  });

  it("shows at most 8 stacked backs and a total above when an opponent has more than 8 cards", () => {
    render(
      <MemoryRouter>
        <CardTableGame
          playersInTurnOrder={[p2, me]}
          currentUser={me}
          currentTurnUsername={me.username}
          myHand={[c("hearts", "A")]}
          handCountsByUsername={{ [me.username]: 1, [p2.username]: 12 }}
          drawPileCount={10}
          discardTop={c("clubs", "2")}
          validPlayableHandIndices={[0]}
        />
      </MemoryRouter>,
    );
    const seatP2 = screen.getByTestId(`seat-${p2.username}`);
    expect(seatP2.querySelectorAll('[data-testid^="opponent-card-back"]')).toHaveLength(8);
    const total = seatP2.querySelector('[data-testid="opponent-hand-total"]');
    expect(total).not.toBeNull();
    expect(total?.textContent).toBe("12");
  });
});
