import type { PlayingCard, SafeUserInfo } from "@shufflr/shared";
import { useEffect, useMemo, useState } from "react";
import CardTableGame from "../../src/games/CardTableGame.tsx";
import useLoginContext from "../../src/hooks/useLoginContext.ts";

function shuffleUsers(users: SafeUserInfo[]): SafeUserInfo[] {
  const copy = [...users];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function makeCard(suit: PlayingCard["suit"], rank: PlayingCard["rank"]): PlayingCard {
  return { suit, rank };
}

const MOCK_BOTS: SafeUserInfo[] = [
  { username: "bot.alpha", display: "TheMagnificentBotAlpha", createdAt: new Date() },
  { username: "bot.beta", display: "Bot Beta", createdAt: new Date() },
  { username: "bot.gamma", display: "Bot Gamma", createdAt: new Date() },
];

export default function CardGamesMock() {
  const { user } = useLoginContext();

  const initialPlayers = useMemo(() => {
    const randomized = shuffleUsers([user, ...MOCK_BOTS]);
    const withoutMe = randomized.filter((p) => p.username !== user.username);
    return [...withoutMe, user];
  }, [user]);

  const [playersInTurnOrder, setPlayersInTurnOrder] = useState<SafeUserInfo[]>(initialPlayers);
  const [turnUsername, setTurnUsername] = useState(
    playersInTurnOrder[0]?.username ?? user.username,
  );
  const [winnerUsername, setWinnerUsername] = useState<string | undefined>(undefined);
  const [myHand, setMyHand] = useState<PlayingCard[]>([]);
  const [botHands, setBotHands] = useState<Record<string, PlayingCard[]>>({});
  const [discardTop, setDiscardTop] = useState<PlayingCard | undefined>(undefined);
  const [discardRest, setDiscardRest] = useState<PlayingCard[]>([]);
  const [drawPile, setDrawPile] = useState<PlayingCard[]>([]);

  function makeDeck(): PlayingCard[] {
    const suits: PlayingCard["suit"][] = ["clubs", "diamonds", "hearts", "spades"];
    const ranks: PlayingCard["rank"][] = [
      "A",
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
    ];
    const deck: PlayingCard[] = [];
    for (const suit of suits) {
      for (const rank of ranks) deck.push(makeCard(suit, rank));
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  }

  function isPlayable(c: PlayingCard, top?: PlayingCard): boolean {
    if (!top) return true;
    return c.rank === top.rank || c.suit === top.suit;
  }

  function nextPlayerLeft(current: string): string {
    const index = playersInTurnOrder.findIndex((p) => p.username === current);
    const next = playersInTurnOrder[(index + 1) % playersInTurnOrder.length];
    return next.username;
  }

  function shuffled(cards: PlayingCard[]): PlayingCard[] {
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function drawOneCard(): PlayingCard | null {
    if (drawPile.length > 0) {
      const [next, ...rest] = drawPile;
      setDrawPile(rest);
      return next;
    }
    if (discardRest.length > 0) {
      const refreshed = shuffled(discardRest);
      const [next, ...rest] = refreshed;
      setDrawPile(rest);
      setDiscardRest([]);
      return next;
    }
    return null;
  }

  function resetGame() {
    const reRandomized = shuffleUsers([user, ...MOCK_BOTS]);
    const withoutMe = reRandomized.filter((p) => p.username !== user.username);
    const ordered = [...withoutMe, user];
    setPlayersInTurnOrder(ordered);

    const deck = makeDeck();
    const handSize = 5;
    const my = deck.splice(0, handSize);
    const botA = deck.splice(0, handSize);
    const botB = deck.splice(0, handSize);
    const botC = deck.splice(0, handSize);
    const top = deck.shift();

    setMyHand(my);
    setBotHands({
      [MOCK_BOTS[0].username]: botA,
      [MOCK_BOTS[1].username]: botB,
      [MOCK_BOTS[2].username]: botC,
    });
    setDiscardTop(top);
    setDiscardRest([]);
    setDrawPile(deck);
    setWinnerUsername(undefined);
    setTurnUsername(ordered[0]?.username ?? user.username);
  }

  useEffect(() => {
    resetGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialize once
  }, []);

  const handCountsByUsername: Record<string, number> = {
    [user.username]: myHand.length,
    [MOCK_BOTS[0].username]: botHands[MOCK_BOTS[0].username]?.length ?? 0,
    [MOCK_BOTS[1].username]: botHands[MOCK_BOTS[1].username]?.length ?? 0,
    [MOCK_BOTS[2].username]: botHands[MOCK_BOTS[2].username]?.length ?? 0,
  };

  const validPlayableHandIndices =
    turnUsername === user.username && !winnerUsername
      ? myHand.map((c, i) => (isPlayable(c, discardTop) ? i : -1)).filter((i) => i >= 0)
      : [];

  function onDrawCard() {
    if (winnerUsername || turnUsername !== user.username) return;
    const newCard = drawOneCard();
    if (!newCard) return;
    setMyHand((h) => [...h, newCard]);
    setTurnUsername(nextPlayerLeft(user.username));
  }

  function onPlayHandIndex(handIndex: number) {
    if (winnerUsername || turnUsername !== user.username) return;
    if (!validPlayableHandIndices.includes(handIndex)) return;
    const played = myHand[handIndex];
    if (!played) return;
    const remaining = myHand.filter((_, i) => i !== handIndex);
    setMyHand(remaining);
    if (discardTop) setDiscardRest((prev) => [...prev, discardTop]);
    setDiscardTop(played);
    if (remaining.length === 0) {
      setWinnerUsername(user.username);
      return;
    }
    setTurnUsername(nextPlayerLeft(user.username));
  }

  useEffect(() => {
    if (winnerUsername || turnUsername === user.username) return;
    const timer = setTimeout(() => {
      const botHand = botHands[turnUsername] ?? [];
      const playableIndex = botHand.findIndex((c) => isPlayable(c, discardTop));
      if (playableIndex >= 0) {
        const played = botHand[playableIndex];
        const remaining = botHand.filter((_, i) => i !== playableIndex);
        setBotHands((prev) => ({ ...prev, [turnUsername]: remaining }));
        if (discardTop) setDiscardRest((prev) => [...prev, discardTop]);
        setDiscardTop(played);
        if (remaining.length === 0) {
          setWinnerUsername(turnUsername);
          return;
        }
      } else {
        const drawn = drawOneCard();
        if (drawn) {
          setBotHands((prev) => ({
            ...prev,
            [turnUsername]: [...(prev[turnUsername] ?? []), drawn],
          }));
        }
      }
      setTurnUsername(nextPlayerLeft(turnUsername));
    }, 650);
    return () => clearTimeout(timer);
    // drawOneCard / nextPlayerLeft close over latest state via functional updates where needed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botHands, discardRest, discardTop, drawPile, turnUsername, user.username, winnerUsername]);

  return (
    <div className="content spacedSection">
      <h2>Card Games Table (UI mock)</h2>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <button type="button" className="secondary narrow" onClick={resetGame}>
          New Quick Game
        </button>
      </div>
      <CardTableGame
        playersInTurnOrder={playersInTurnOrder}
        currentUser={user}
        currentTurnUsername={turnUsername}
        winnerUsername={winnerUsername}
        myHand={myHand}
        handCountsByUsername={handCountsByUsername}
        drawPileCount={drawPile.length}
        discardTop={discardTop}
        validPlayableHandIndices={validPlayableHandIndices}
        onDrawCard={onDrawCard}
        onPlayHandIndex={onPlayHandIndex}
        canInteract={turnUsername === user.username && !winnerUsername}
      />
    </div>
  );
}
