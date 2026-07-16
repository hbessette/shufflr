import "./GamePicker.css";
import { gamePlayerLimits, type GameKey } from "@shufflr/shared";
import { gameNames } from "../util/consts.ts";
import { Users } from "lucide-react";

const gameDescriptions: Record<GameKey, string> = {
  nim: "Take turns removing objects. Force your opponent to take the last one.",
  guess: "Take your best guess at a number.",
  crazyEights: "Shed all your cards first. Eights are wild.",
  switch: "A fast-paced shedding game — match suit or rank to play.",
  president: "Climb the social ladder. Last with cards becomes the toilet.",
  euchre: "A classic 4-player trick-taking game. Call trump and win tricks with your partner.",
  pinochle:
    "A partnership trick-taking game with a 48-card double deck. Bid, meld, and play to 200.",
  spades:
    "A partnership trick-taking game. Bid your tricks and make your contract — spades always trump.",
  ginRummy: "Draw and discard to form melds. Knock when your deadwood is low enough to win.",
};

export function playerRange(key: GameKey): string {
  const { min, max } = gamePlayerLimits[key];
  if (max === null) return `${min}+ players`;
  if (min === max) return `${min} players`;
  return `${min}–${max} players`;
}

interface GamePickerProps {
  selected: GameKey | "" | null;
  onSelect: (key: GameKey) => void;
  disabled?: boolean;
}

export default function GamePicker({ selected, onSelect, disabled = false }: GamePickerProps) {
  return (
    <div className="gamepicker-grid">
      {(Object.entries(gameNames) as [GameKey, string][]).map(([key, name]) => (
        <button
          key={key}
          type="button"
          className={`gamepicker-card${selected === key ? " selected" : ""}`}
          onClick={() => onSelect(key)}
          disabled={disabled}
        >
          <div className="gamepicker-card-name">{name}</div>
          <div className="gamepicker-card-desc">{gameDescriptions[key]}</div>
          <div className="gamepicker-card-meta">
            <Users size={12} />
            <span>{playerRange(key)}</span>
          </div>
        </button>
      ))}
    </div>
  );
}
