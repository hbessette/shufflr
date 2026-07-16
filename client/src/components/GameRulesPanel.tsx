import "./GameRulesPanel.css";
import { useState } from "react";
import type { GameKey } from "@shufflr/shared";

interface GameRulesPanelProps {
  gameType: GameKey;
}

interface RuleSection {
  title: string;
  items: string[];
}

function getGameRules(gameType: GameKey): { overview: string; sections: RuleSection[] } {
  switch (gameType) {
    case "nim":
      return {
        overview:
          "A two-player strategy game. Players take turns removing tokens from a pile of 21. The player forced to take the last token loses.",
        sections: [
          {
            title: "Setup",
            items: ["The game begins with 21 tokens.", "Two players take turns."],
          },
          {
            title: "Gameplay",
            items: [
              "On your turn, remove 1, 2, or 3 tokens from the pile.",
              "The number you remove must not exceed the tokens remaining.",
            ],
          },
          {
            title: "Winning",
            items: [
              "The player who is forced to take the last token loses.",
              "Try to leave your opponent with exactly 1 token!",
            ],
          },
        ],
      };

    case "guess":
      return {
        overview:
          "A number guessing game. A secret number between 1 and 100 is chosen at random. All players guess simultaneously and the closest guess wins.",
        sections: [
          {
            title: "Setup",
            items: [
              "A secret number from 1 to 100 is randomly chosen.",
              "All players submit their guesses independently.",
            ],
          },
          {
            title: "Gameplay",
            items: [
              "Enter your guess (a number from 1 to 100).",
              "You cannot see other players' guesses until everyone has submitted.",
              "You can only guess once per game.",
            ],
          },
          {
            title: "Winning",
            items: [
              "Once all players have guessed, the secret number and all guesses are revealed.",
              "The player whose guess is closest to the secret number wins.",
            ],
          },
        ],
      };

    case "crazyEights":
      return {
        overview:
          "A classic card-shedding game. Match the top card of the discard pile by suit or rank, or play an 8 to change the suit. First to empty their hand wins.",
        sections: [
          {
            title: "Setup",
            items: [
              "Each player is dealt 7 cards (2 players) or 5 cards (3+ players).",
              "One card is flipped from the draw pile to start the discard pile (never an 8).",
            ],
          },
          {
            title: "On Your Turn",
            items: [
              "Play a card that matches the discard pile's active suit or rank.",
              "An 8 can be played on anything — you then declare a new suit.",
              "If you can't play, draw one card. Drawing ends your turn.",
            ],
          },
          {
            title: "Special Cards",
            items: ["8 — Wild card. Play it anytime and choose the new active suit."],
          },
          {
            title: "Winning",
            items: ["The first player to get rid of all their cards wins."],
          },
        ],
      };

    case "switch":
      return {
        overview:
          "A card-shedding game with special card effects. Play cards matching the discard pile's suit or rank, use action cards strategically, and be the first to empty your hand.",
        sections: [
          {
            title: "Setup",
            items: [
              "Each player is dealt 7 cards.",
              "One non-special card is flipped to start the discard pile.",
            ],
          },
          {
            title: "On Your Turn",
            items: [
              "Play a card matching the active suit or the top card's rank.",
              "If a draw penalty is pending, you must stack or draw.",
              "If you can't play, draw the required number of cards (1 normally, more if a penalty is active). Drawing ends your turn.",
            ],
          },
          {
            title: "Special Cards",
            items: [
              "Ace — Wild card. Play it anytime and declare a new suit.",
              "2 — Next player must draw 2 cards (stacks: play another 2 to pass the penalty along, adding 2 more).",
              "8 — Skip the next player's turn. In a 2-player game, you get another turn.",
              "10 — Reverses the direction of play.",
              "Black Jack (♠/♣) — Next player must draw 5 cards (stacks with other Black Jacks).",
              "Red Jack (♥/♦) — Cancels or reduces a pending Black Jack penalty by 5.",
            ],
          },
          {
            title: "Winning",
            items: ["The first player to get rid of all their cards wins."],
          },
        ],
      };

    case "euchre":
      return {
        overview:
          "A 4-player partnership trick-taking game played on a 24-card deck. Partners sit across from each other (P1 & P3 vs P2 & P4). Call trump, win tricks, and be the first team to reach 10 points.",
        sections: [
          {
            title: "Setup",
            items: [
              "Four players form two teams: seats 1 & 3 vs seats 2 & 4.",
              "A 24-card deck is used: 9, 10, J, Q, K, A in each of the four suits.",
              "Each player is dealt 5 cards. One card is turned face-up to propose trump.",
              "The game is played over multiple rounds until a team reaches 10 points.",
            ],
          },
          {
            title: "Bidding — Round 1",
            items: [
              "Starting left of the dealer, each player decides to Order Up or Pass.",
              "Ordering Up accepts the face-up card's suit as trump. The dealer picks it up and discards one card.",
              "If all four players pass, bidding moves to Round 2.",
            ],
          },
          {
            title: "Bidding — Round 2",
            items: [
              "Each player may call any suit as trump except the suit that was turned down.",
              "The dealer must call a suit — they cannot pass (Stick the Dealer rule).",
              "The team that calls trump is the calling team for this round.",
            ],
          },
          {
            title: "Trump and the Bowers",
            items: [
              "The Jack of the trump suit is the Right Bower — the highest trump card.",
              "The Jack of the same-color suit is the Left Bower — the second-highest trump, and counts as a trump card (not its printed suit).",
              "Full trump ranking (low → high): 9, 10, Q, K, A, Left Bower, Right Bower.",
            ],
          },
          {
            title: "Playing Tricks",
            items: [
              "The player to the dealer's left leads the first trick each round.",
              "You must follow the led suit if you have a card of that suit (the Left Bower counts as trump, not its printed suit).",
              "If you cannot follow suit, you may play any card.",
              "The highest trump wins; if no trump was played, the highest card of the led suit wins.",
              "The winner of each trick leads the next.",
            ],
          },
          {
            title: "Scoring",
            items: [
              "The calling team wins 3 or 4 tricks → 1 point.",
              "The calling team wins all 5 tricks (a March) → 2 points.",
              "The calling team wins fewer than 3 tricks (Euchred) → the other team earns 2 points.",
              "First team to 10 points wins.",
            ],
          },
        ],
      };

    case "ginRummy":
      return {
        overview:
          "A 2-player draw-and-discard card game. Form sets and runs (melds) to reduce your deadwood. Knock when your unmelded cards total 10 or less — or go Gin with zero deadwood. First to 100 points wins.",
        sections: [
          {
            title: "Setup",
            items: [
              "Each player is dealt 10 cards from a standard 52-card deck.",
              "One card is turned face-up to start the discard pile; the rest form the stock.",
              "The non-dealer moves first.",
              "Ace is always low (A-2-3 is a valid run; Q-K-A is not).",
            ],
          },
          {
            title: "Melds",
            items: [
              "Set: 3 or 4 cards of the same rank (e.g. 7♠ 7♥ 7♦).",
              "Run: 3 or more consecutive cards of the same suit (e.g. 4♥ 5♥ 6♥).",
              "Cards not in any meld are deadwood; face cards count 10, Ace counts 1.",
            ],
          },
          {
            title: "On Your Turn",
            items: [
              "Draw phase: draw the top card from the stock or take the top discard.",
              "Discard phase: discard one card from your hand (you cannot discard the card you just drew from the discard pile).",
              "Instead of a plain discard, you may Knock if your remaining deadwood would be 10 or less.",
            ],
          },
          {
            title: "Knocking",
            items: [
              "Select which card to discard and press Knock to end the round.",
              "The knocker reveals their hand; the opponent then lays off their deadwood onto the knocker's melds (done automatically).",
              "If the knocker's deadwood is less than the opponent's, the knocker scores the difference.",
              "Undercut: if the opponent's remaining deadwood is equal or less, the opponent scores 10 points plus the difference.",
            ],
          },
          {
            title: "Gin",
            items: [
              "If you knock with 0 deadwood, you have Gin.",
              "The opponent cannot lay off cards on a Gin hand.",
              "Gin scores 20 points plus the opponent's full deadwood value.",
            ],
          },
          {
            title: "Winning",
            items: [
              "The game is played over multiple rounds.",
              "The first player to reach 100 points wins.",
              "If both players reach 100 in the same round, the player with the higher score wins; a tie is a draw.",
            ],
          },
        ],
      };

    case "pinochle":
      return {
        overview:
          "A 4-player partnership trick-taking game played with a 48-card double deck (9 through Ace, two copies of each). Partners sit across from each other. Bid to declare trump, score meld from your hand, win tricks to capture counter cards, and be the first team to reach 200 points.",
        sections: [
          {
            title: "Setup",
            items: [
              "Four players form two teams: seats 1 & 3 vs seats 2 & 4.",
              "A 48-card deck is used: A, 10, K, Q, J, 9 in each suit, with two copies of every card.",
              "Each player is dealt 12 cards.",
              "Card rank order (high to low): A, 10, K, Q, J, 9.",
            ],
          },
          {
            title: "Bidding",
            items: [
              "Starting left of the dealer and going clockwise, players bid or pass.",
              "The minimum bid is 20. Each bid must exceed the previous.",
              "Once you pass, you are out for the round.",
              "The last remaining bidder wins the auction and declares trump.",
              "If all three opponents pass before the dealer bids, the dealer wins at 20.",
            ],
          },
          {
            title: "Meld",
            items: [
              "After trump is declared, each player's meld is calculated automatically.",
              "Meld is scored after tricks are played — the declaring team only scores meld if they make their bid.",
              "Run (A-10-K-Q-J of trump): 15 pts. Double run: 150 pts.",
              "Royal Marriage (K+Q of trump): 4 pts each pair not in a run.",
              "Common Marriage (K+Q of non-trump): 2 pts each pair.",
              "Aces Around (one A per suit): 10 pts. Double: 100 pts.",
              "Kings Around: 8 pts. Double: 80 pts.",
              "Queens Around: 6 pts. Double: 60 pts.",
              "Jacks Around: 4 pts. Double: 40 pts.",
              "Pinochle (J♦ + Q♠): 4 pts. Double: 30 pts.",
              "Nine of Trump: 1 pt each (0, 1, or 2).",
            ],
          },
          {
            title: "Playing Tricks",
            items: [
              "The high bidder leads the first trick of each round.",
              "Must follow the led suit if possible.",
              "When following suit, you must play a card that beats the current winning card if you have one (must head).",
              "If you cannot follow suit, you must play trump if you have it. You must also head the current trump if possible.",
              "If you have no trump either, you may play any card.",
              "The highest trump wins; if no trump was played, the highest card of the led suit wins.",
              "The winner of each trick leads the next.",
            ],
          },
          {
            title: "Scoring",
            items: [
              "Counter cards (A, 10, K) are worth 1 point each when captured in tricks.",
              "The team that wins the last trick earns 1 bonus point.",
              "Total trick points available: 25 (24 counters + 1 for last trick).",
              "Declaring team: if their meld + trick points ≥ their bid AND they captured at least 1 counter, they score meld + trick points. Otherwise their bid is subtracted from their score.",
              "Defending team always scores their team meld + trick points.",
              "First team to reach 200 points wins. If tied at 200, play continues.",
            ],
          },
        ],
      };

    case "president":
      return {
        overview:
          "A multi-round trick-based card game. Play sets of cards to beat the current trick, earn role rankings each round, and aim to be President after the final round to win.",
        sections: [
          {
            title: "Setup",
            items: [
              "The full deck is dealt evenly among all players.",
              "The game consists of 3 rounds.",
              "The player holding the 3♣ opens the first round by playing it.",
            ],
          },
          {
            title: "Card Rankings (low to high)",
            items: [
              "3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2",
              "2 is the highest rank and acts as a bomb (see below).",
            ],
          },
          {
            title: "On Your Turn",
            items: [
              "Play one or more cards of the same rank that beat the current trick.",
              "The set you play must match or exceed the trick size (singles, doubles, triples).",
              "Cards must be strictly higher in rank than the current trick.",
              "If you can't or don't want to play, you may pass (unless you're leading).",
            ],
          },
          {
            title: "Tricks",
            items: [
              "A trick starts when a player leads (plays onto an empty board).",
              "Other players must match the set size with a higher rank, or pass.",
              "When all other players pass, the trick is cleared and the last player who played leads the next trick.",
            ],
          },
          {
            title: "Bombs (2s)",
            items: [
              "Playing 2(s) immediately clears the trick, regardless of the current rank.",
              "If the trick is doubles, you need two 2s to bomb. Triples require three 2s.",
              "After bombing, you lead the next trick.",
            ],
          },
          {
            title: "Roles",
            items: [
              "After each round, players are ranked by when they went out:",
              "1st out → President, 2nd → Vice President, etc.",
              "Last out → Toilet, 2nd to last → Vice Toilet.",
              "In a 3-player game: President, Middler, Toilet.",
            ],
          },
          {
            title: "Trading Phase",
            items: [
              "Before rounds 2 and 3, a trading phase occurs.",
              "The President requests a specific rank from the Toilet. If the Toilet has it, it's automatically given.",
              "The President then returns any card of their choice to the Toilet.",
              "In 4+ player games, the Vice President and Vice Toilet also trade.",
              "If the requested card isn't in the target's hand, the trade is skipped.",
            ],
          },
          {
            title: "Winning",
            items: [
              "After all 3 rounds, whoever holds the President role wins the game.",
              "The player with the 3♣ always starts each round.",
            ],
          },
        ],
      };

    case "spades":
      return {
        overview:
          "A 4-player partnership trick-taking game. Spades are always trump. Bid how many tricks you'll win, then make your contract. First team to 200 points wins.",
        sections: [
          {
            title: "Setup",
            items: [
              "Four players form two teams: seats 1 & 3 vs seats 2 & 4.",
              "The full 52-card deck is dealt — 13 cards per player.",
              "Card rank (low → high): 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A.",
              "Spades are always trump — they beat every other suit.",
            ],
          },
          {
            title: "Bidding",
            items: [
              "Starting with the player to the dealer's left, each player bids how many tricks they expect to win.",
              "Bids range from 0 (Nil) to 13. Every player must bid; no passing.",
              "Nil: a bid of 0 means you bet you'll take zero tricks. Succeeding scores +100 for your team; failing scores −100.",
              "Team bid = sum of both partners' bids (Nil counts as 0).",
            ],
          },
          {
            title: "Playing Tricks",
            items: [
              "The player to the dealer's left leads the first trick.",
              "You must follow the led suit if you can. If you can't, play any card.",
              "Spades cannot be led until they have been 'broken' (a spade was played on a non-spade led trick) — unless spades are all you have left.",
              "Highest spade wins; if no spades were played, highest card of the led suit wins.",
              "Winner of each trick leads the next.",
            ],
          },
          {
            title: "Scoring",
            items: [
              "Making your bid: 10 × bid + 1 point per overtrick (bag).",
              "Failing your bid: −10 × bid.",
              "Bags: every 10 accumulated overtricks costs your team 100 points.",
              "Nil bonus/penalty is applied on top of the team's regular score.",
              "First team to reach 200 points wins.",
            ],
          },
        ],
      };
  }
}

function CollapsibleSection({ title, items }: RuleSection) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rulesSection">
      <button className="rulesSectionHeader" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="rulesSectionChevron" data-open={open}>
          ▸
        </span>
        {title}
      </button>
      {open && (
        <ul className="rulesSectionList">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function GameRulesPanel({ gameType }: GameRulesPanelProps) {
  const { overview, sections } = getGameRules(gameType);
  return (
    <div className="rulesContainer">
      <div className="rulesScroller">
        <p className="rulesOverview">{overview}</p>
        {sections.map((section) => (
          <CollapsibleSection key={section.title} {...section} />
        ))}
      </div>
    </div>
  );
}
