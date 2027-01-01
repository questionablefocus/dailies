import { gameUis } from ".";
import type { GameSlug } from "../../games/catalog";

/** How every game icon is drawn: outlines in the text colour, so icons drawn elsewhere (the Friends board) match. */
export const ICON_STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/**
 * A game's icon (its UI's `Icon`), a 24×24 drawing in the text colour for showing beside its name. Hidden from screen
 * readers, since the name is always next to it.
 */
export function GameIcon({ game, className = "size-6 shrink-0" }: { game: GameSlug; className?: string }) {
  const { Icon } = gameUis[game];
  return (
    <svg viewBox="0 0 24 24" {...ICON_STROKE} aria-hidden="true" focusable="false" className={className}>
      <Icon />
    </svg>
  );
}
