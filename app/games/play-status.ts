import type { GameSlug } from "../../games/catalog";
import type { PlaySoFar } from "../../server/puzzles-with-plays";

/** How far a player has got with a puzzle, for cards and lists. */
export type PlayState = "not-started" | "in-progress" | "done";

const PLAY_STATE_LABELS: Record<PlayState, string> = {
  "not-started": "Play",
  "in-progress": "In progress",
  done: "Done",
};

export function playStateOf(play: Pick<PlaySoFar<GameSlug>, "status"> | null): PlayState {
  if (play === null) return "not-started";
  return play.status === "finished" ? "done" : "in-progress";
}

export function playStateLabel(state: PlayState): string {
  return PLAY_STATE_LABELS[state];
}

/** The badge colours for each state, in a game's theme: its full colour invites a first play. */
export function playStateColours(state: PlayState, theme: { fill: string; soft: string }): string {
  return { "not-started": theme.fill, "in-progress": theme.soft, done: "bg-stone-200 text-stone-800" }[state];
}
