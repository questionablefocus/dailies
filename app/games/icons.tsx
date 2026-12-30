import { gameUis } from ".";
import type { GameSlug } from "../../games/catalog";

/**
 * A game's icon (its UI's `Icon`), a 24×24 drawing in the text colour for showing beside its name. Hidden from screen
 * readers, since the name is always next to it.
 */
export function GameIcon({ game, className = "size-6 shrink-0" }: { game: GameSlug; className?: string }) {
  const { Icon } = gameUis[game];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-game-icon={game}
      className={className}
    >
      <Icon />
    </svg>
  );
}
