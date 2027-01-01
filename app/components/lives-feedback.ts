import { pluralise } from "../../games/counts";
import { LIVES } from "../../games/lives";
import { moveLogRefusalMessage } from "./move-log";

/** A mistake is shown in its own calm colour; every other message is plain. */
export type LivesFeedbackKind = "mistake" | "plain";

/** A message for the player in a game with lives, and how it's shown. */
export interface LivesFeedback {
  message: string;
  kind: LivesFeedbackKind;
}

/** A mistake gets a calm amber, not an alarming red; every other message is plain. */
export const LIVES_FEEDBACK_STYLES: Readonly<Record<LivesFeedbackKind, string>> = {
  mistake: "bg-amber-100 text-amber-950",
  plain: "bg-stone-200 text-stone-800",
};

const OUT_OF_LIVES_MESSAGE = "Out of lives. Restart to try again.";

/** What a restart says: the grid is clear and every life is back, such as "Grid cleared. 3 lives." */
export const RESTARTED_FEEDBACK: LivesFeedback = {
  message: `Grid cleared. ${pluralise(LIVES, "life", "lives")}.`,
  kind: "plain",
};

/** The end of a mistake's message: the lives left, such as "2 lives left.", or that they're all gone. */
export function afterMistakeMessage(livesLeft: number): string {
  return livesLeft === 0 ? OUT_OF_LIVES_MESSAGE : `${pluralise(livesLeft, "life", "lives")} left.`;
}

/** The refusals every game with lives and a move log shares, for the player. */
export function livesRefusalMessage(reason: "out_of_lives" | "lives_left" | "solved" | "too_many_moves"): string {
  switch (reason) {
    case "out_of_lives":
      return OUT_OF_LIVES_MESSAGE;
    case "lives_left":
      return "You can restart once you're out of lives.";
    case "solved":
    case "too_many_moves":
      return moveLogRefusalMessage(reason);
  }
}
