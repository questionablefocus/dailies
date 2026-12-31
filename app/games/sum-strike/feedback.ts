import {
  afterMistakeMessage,
  type LivesFeedback,
  livesRefusalMessage,
  OUT_OF_LIVES_MESSAGE,
  RESTARTED_FEEDBACK,
} from "~/components/lives-feedback";

import type { MoveEffect } from "../../../games/sum-strike/board";
import type { SubmitMoveRefusal } from "../../../games/sum-strike/progress";

/** Why a move wasn't made, for the player. */
export function refusalFeedback(reason: SubmitMoveRefusal): LivesFeedback {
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
    case "lives_left":
    case "solved":
    case "too_many_moves":
      return livesRefusalMessage(reason);
  }
}

/** What a move did, for the player, when it's worth saying. */
export function effectFeedback(effect: MoveEffect, livesLeft: number): LivesFeedback | undefined {
  if (effect === "mistake") {
    const message =
      livesLeft === 0
        ? `That number stays in. ${OUT_OF_LIVES_MESSAGE}`
        : `That number stays in. It's circled for you. ${afterMistakeMessage(livesLeft)}`;
    return { message, kind: "mistake" };
  }
  if (effect === "restarted") return RESTARTED_FEEDBACK;
  return undefined;
}
