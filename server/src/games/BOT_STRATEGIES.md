# Bot Strategies

Every game has a bot that can fill empty seats. Bots are meant to be competent
enough for a practice game — they follow the rules correctly but aren't trying
to be world-class. Here's what each one does.

---

## Nim

Picks a random number between 1 and 3 (capped at however many tokens remain).
Pure random — no strategy.

## Guess

Picks a random number from 1 to 100. Nothing clever here.

## Crazy Eights

Scans its hand for any card that's legal to play (matches the active suit,
matches the top card's rank, or is an 8). If it finds one, it plays it at
random. If it plays an 8, it declares a random suit. If nothing is playable,
it draws.

## Switch

Same idea as Crazy Eights but respects Switch's penalty system:

- If a draw-2 is pending, it only looks for 2s to stack.
- If a Black Jack penalty is pending, it looks for a Black Jack to stack or a
  Red Jack to cancel it.
- Otherwise it finds any legal card (matching suit, matching rank, or an Ace).
- Aces declare a random suit. If nothing works, it draws.

## President

**Trading phase:** When the bot is President or VP and needs to request a
card, it asks for a random rank. When returning a card, it gives back a random
one.

**Playing phase:**

- If the board is empty (leading), it plays a single card of a random rank.
- If following a trick, it groups its hand by rank and looks for a set that's
  the right size and beats the current trick. Picks a valid play at random.
- 2s are treated as bombs — the bot will play them to clear the trick if it
  has enough to match the trick size.
- If required to lead with the 3 of clubs, it does.
- If it can't beat the trick, it passes.

## Euchre

**Bidding round 1:** Counts how many cards it holds of the up card's suit
(including the left bower). If it has 3 or more, it orders up. Otherwise it
passes.

**Discarding:** After ordering up gives the dealer a 6th card, the bot
discards one at random.

**Bidding round 2:** Checks each valid suit (excluding the one that was turned
down) and calls the first one where it holds 3+ cards. If nothing is strong
enough but it's the dealer and must call (stick-the-dealer), it picks a random
valid suit. Otherwise it passes.

**Playing:** Builds the list of legal cards — if a suit was led and the bot
can follow (accounting for the left bower counting as trump), it must. Then it
picks a random legal card. No attempt to play high or low strategically.

## Gin Rummy

This is the smartest bot. It uses the same `findBestMelds` solver that the
game engine uses to evaluate hands.

**Drawing:** Simulates picking up the top discard, then tries every possible
single-card discard from the resulting 11-card hand. If any combination has
lower deadwood than the current hand, it takes the discard. Otherwise it draws
from the stock pile.

**Discarding:** Tries discarding each card in hand (respecting the rule that
you can't immediately return the card you just drew from the discard pile) and
picks whichever discard leaves the lowest deadwood.

**Knocking:** If the best possible deadwood after discarding is 10 or less,
the bot knocks instead of doing a normal discard. It will go Gin automatically
if the deadwood reaches 0.

## Pinochle

A simple, rule-following bot with very lightweight heuristics across all
phases:

**Bidding:**

- If it’s the only player left who hasn’t passed, it is forced to bid slightly
  above the current high bid (minimum 20).
- Otherwise, it estimates hand strength by counting high cards (Aces and 10s).
- If no one has bid yet and it has 4+ high cards, it opens with a bid of 20.
- In all other cases, it passes.

**Declare Trump:**

- Evaluates each suit and selects the one that produces the highest meld
  score.

**Playing:**

- Computes all legal plays based on trick rules (following suit, trump, etc.).
- Chooses randomly among valid cards — no positional or trick-taking strategy.

## Spades

This bot gives weights to each card in its hand to allow for a semi-logical
approach to the bidding phase. The weights are based on the card's rank and
suit, with spades being the most valuable.

Once bidding is complete, the bot does the same as other bots and simply picks
a random valid card to play in-turn. It doesn't attempt to play strategically
during the trick-taking phase.
