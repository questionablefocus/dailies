import type { GameTheme } from "../games/game-ui";
import { type PlayState, playStateColours, playStateLabel } from "../games/play-status";

/** "Play", "In progress" or "Done" as a badge in the game's colours. */
export function PlayStateBadge({ state, theme }: { state: PlayState; theme: GameTheme }) {
  return (
    <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${playStateColours(state, theme)}`}>
      {playStateLabel(state)}
    </span>
  );
}
