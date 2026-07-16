import { type GameKey } from "@shufflr/shared";

export const gameNames: { [key in GameKey]: string } = {
  nim: "Nim",
  guess: "Number Guesser",
  crazyEights: "Crazy Eights",
  switch: "Switch",
  president: "President",
  euchre: "Euchre",
  spades: "Spades",
  ginRummy: "Gin Rummy",
  pinochle: "Pinochle",
};
