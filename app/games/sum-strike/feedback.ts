import { moveLogRefusalMessage } from "~/components/move-log";
import { pluralise } from "~/components/numbers";

import { LIVES, type MoveEffect } from "../../../games/sum-strike/board";
import type { SubmitMoveRefusal } from "../../../games/sum-strike/progress";

/** A mistake is shown in its own calm colour; every other message is plain. */
export type FeedbackKind = "mistake" | "plain";

/** A message for the player, and how it's shown. */
export interface SumStrikeFeedback {
  message: string;
  kind: FeedbackKind;
}

const OUT_OF_LIVES = "Out of lives. Restart to try again.";

/** Why a move wasn't made, for the player. */
export function refusalFeedback(reason: SubmitMoveRefusal): SumStrikeFeedback {
  return { message: refusalMessage(reason), kind: "plain" };
}

function refusalMessage(reason: SubmitMoveRefusal): string {
  switch (reason) {
    case "cell_struck":
      return "That number is already struck out.";
    case "cell_circled":
      return "That number is circled. Uncircle it to strike it out.";
    case "not_circled":
      return "That number isn't circled.";
    case "fixed_circle":
      return "That number stays in. It can't be changed.";
    case "out_of_lives":
      return OUT_OF_LIVES;
    case "lives_left":
      return "You can restart once you're out of lives.";
    case "solved":
    case "too_many_moves":
      return moveLogRefusalMessage(reason);
  }
}

/** What a move did, for the player, when it's worth saying. */
export function effectFeedback(effect: MoveEffect, livesLeft: number): SumStrikeFeedback | undefined {
  if (effect === "mistake") {
    const message =
      livesLeft === 0
        ? `That number stays in. ${OUT_OF_LIVES}`
        : `That number stays in. It's circled for you. ${pluralise(livesLeft, "life", "lives")} left.`;
    return { message, kind: "mistake" };
  }
  if (effect === "restarted") return { message: `Grid cleared. You have ${LIVES} lives again.`, kind: "plain" };
  return undefined;
}
