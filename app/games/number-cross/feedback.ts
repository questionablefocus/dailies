import { moveLogRefusalMessage } from "~/components/move-log";
import { pluralise } from "~/components/numbers";

import { LIVES, type Move, type MoveEffect } from "../../../games/number-cross/board";
import type { SubmitMoveRefusal } from "../../../games/number-cross/progress";

/** A mistake is shown in its own calm colour; every other message is plain. */
export type FeedbackKind = "mistake" | "plain";

/** A message for the player, and how it's shown. */
export interface NumberCrossFeedback {
  message: string;
  kind: FeedbackKind;
}

const OUT_OF_LIVES = "Out of lives. Restart to try again.";

/** Why a move wasn't made, for the player. */
export function refusalFeedback(reason: SubmitMoveRefusal, move: Move): NumberCrossFeedback {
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
      return OUT_OF_LIVES;
    case "lives_left":
      return "You can restart once you're out of lives.";
    case "solved":
    case "too_many_moves":
      return moveLogRefusalMessage(reason);
  }
}

/** What a move did, for the player, when it's worth saying. */
export function effectFeedback(effect: MoveEffect, move: Move, livesLeft: number): NumberCrossFeedback | undefined {
  if (effect === "mistake" && move.action === "place") {
    const after = livesLeft === 0 ? OUT_OF_LIVES : `${pluralise(livesLeft, "life", "lives")} left.`;
    return { message: `${move.number} doesn't go there. ${after}`, kind: "mistake" };
  }
  if (effect === "restarted") return { message: `Grid cleared. You have ${LIVES} lives again.`, kind: "plain" };
  return undefined;
}
