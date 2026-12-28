/** How far a player has got with a puzzle, in words, for cards and lists. */
export type PlayStatus =
  | { state: "not-started" }
  | {
      state: "in-progress" | "done";
      /** Such as "3 of 6 guesses" or "Solved in 4". */
      detail: string;
    };

export type PlayState = PlayStatus["state"];

export const NOT_STARTED: PlayStatus = { state: "not-started" };

const PLAY_STATE_LABELS: Record<PlayState, string> = {
  "not-started": "Play",
  "in-progress": "In progress",
  done: "Done",
};

export function playStatusLabel(status: PlayStatus): string {
  return PLAY_STATE_LABELS[status.state];
}

/** The badge colours for each state, in a game's theme: its full colour invites a first play. */
export function playStateColours(state: PlayState, theme: { fill: string; soft: string }): string {
  return { "not-started": theme.fill, "in-progress": theme.soft, done: "bg-stone-200 text-stone-800" }[state];
}
