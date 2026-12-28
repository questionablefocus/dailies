import type { GameTheme } from "../games/game-ui";
import { type PlayStatus, playStateColours, playStatusLabel } from "../games/play-status";

/** "Play", "In progress" or "Done" as a badge in the game's colours. */
export function PlayStatusBadge({ status, theme }: { status: PlayStatus; theme: GameTheme }) {
  return (
    <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${playStateColours(status.state, theme)}`}>
      {playStatusLabel(status)}
    </span>
  );
}
