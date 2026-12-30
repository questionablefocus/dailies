import type { ReactNode, Ref } from "react";

import type { GameTheme } from "../games/game-ui";
import { GameButton } from "./GameButton";

/**
 * A rounded control under a game (Enter, Undo, Shuffle, …); the primary one is filled in the game's colour, and so is
 * a toggle while it's on (`pressed`, such as Sudoku's Notes).
 */
export function ControlButton({
  theme,
  onClick,
  disabled = false,
  primary = false,
  pressed,
  ref,
  children,
}: {
  theme: GameTheme;
  /** For a game that moves focus to the button, such as Sum Strike's Restart. */
  ref?: Ref<HTMLButtonElement>;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  /** For a toggle: whether it's on. Left out, the button isn't a toggle. */
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <GameButton
      ref={ref}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={`rounded-full border-2 px-5 py-2 font-medium disabled:opacity-40 ${
        primary || pressed ? `border-transparent ${theme.fill}` : "border-stone-300 bg-white text-stone-800"
      }`}
    >
      {children}
    </GameButton>
  );
}
