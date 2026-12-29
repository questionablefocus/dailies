import type { GameTheme } from "../games/game-ui";
import { type PlayStatus, playStateColours, playStatusLabel } from "../games/play-status";

/** "Play", "In progress" or "Done" as a badge in the game's colours, followed by how far the player got. */
export function PlayStatusSummary({ status, theme }: { status: PlayStatus; theme: GameTheme }) {
  return (
    <span className="inline-flex items-center gap-x-3">
      <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${playStateColours(status.state, theme)}`}>
        {playStatusLabel(status)}
      </span>
      {status.state !== "not-started" && <span className="text-sm font-medium text-stone-700">{status.detail}</span>}
    </span>
  );
}
