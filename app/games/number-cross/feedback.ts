import {
  afterMistakeMessage,
  type LivesFeedback,
  livesRefusalMessage,
  RESTARTED_FEEDBACK,
} from "~/components/lives-feedback";

import type { Move, MoveEffect } from "../../../games/number-cross/board";
import type { SubmitMoveRefusal } from "../../../games/number-cross/progress";

/** Why a move wasn't made, for the player. */
export function refusalFeedback(reason: SubmitMoveRefusal, move: Move): LivesFeedback {
  return { message: refusalMessage(reason, move.action === "place" ? move.number : undefined), kind: "plain" };
}

function refusalMessage(reason: SubmitMoveRefusal, number: number | undefined): string {
  switch (reason) {
    case "not_a_blank":
      return "Choose an empty square for that number.";
    case "cell_filled":
      return "That square is already filled.";
    case "not_in_bank":
      return `No ${number} left in the bank.`;
    case "ruled_out":
      return `${number} is ruled out here.`;
    case "out_of_lives":
    case "lives_left":
    case "solved":
    case "too_many_moves":
      return livesRefusalMessage(reason);
  }
}

/** What a move did, for the player, when it's worth saying. */
export function effectFeedback(effect: MoveEffect, move: Move, livesLeft: number): LivesFeedback | undefined {
  if (effect === "mistake" && move.action === "place") {
    return { message: `${move.number} doesn't go there. ${afterMistakeMessage(livesLeft)}`, kind: "mistake" };
  }
  if (effect === "restarted") return RESTARTED_FEEDBACK;
  return undefined;
}
