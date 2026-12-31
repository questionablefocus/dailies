import { moveLogRefusalMessage } from "~/components/move-log";
import { pluralise } from "~/components/numbers";

import { LIVES, type MoveEffect } from "../../../games/number-cross/board";
import type { SubmitMoveRefusal } from "../../../games/number-cross/progress";

/** A mistake is shown in its own calm colour; every other message is plain. */
export type FeedbackKind = "mistake" | "plain";

/** A message for the player, and how it's shown. */
export interface NumberCrossFeedback {
  message: string;
  kind: FeedbackKind;
}

const OUT_OF_LIVES = "Out of lives. Restart to try again.";

/** Why a number wasn't placed, for the player. */
export function refusalFeedback(reason: SubmitMoveRefusal, number: number): NumberCrossFeedback {
  return { message: refusalMessage(reason, number), kind: "plain" };
}

function refusalMessage(reason: SubmitMoveRefusal, number: number): string {
  switch (reason) {
    case "not_a_blank":
      return "Choose an empty square for that number.";
    case "cell_filled":
      return "That square is already filled.";
    case "not_in_bank":
      return `No ${number} left in the bank.`;
    case "ruled_out":
      return ruledOutMessage(number);
    case "out_of_lives":
      return OUT_OF_LIVES;
    case "lives_left":
      return "You can restart once you're out of lives.";
    case "solved":
    case "too_many_moves":
      return moveLogRefusalMessage(reason);
  }
}

/** A number already found wrong for the chosen square: refused, at no cost. */
export function ruledOutMessage(number: number): string {
  return `${number} is ruled out here.`;
}

/** What a move did, for the player, when it's worth saying. */
export function effectFeedback(effect: MoveEffect, number: number, livesLeft: number): NumberCrossFeedback | undefined {
  if (effect === "mistake") {
    const after = livesLeft === 0 ? OUT_OF_LIVES : `${pluralise(livesLeft, "life", "lives")} left.`;
    return { message: `${number} doesn't go there. ${after}`, kind: "mistake" };
  }
  if (effect === "restarted") return { message: `Grid cleared. You have ${LIVES} lives again.`, kind: "plain" };
  return undefined;
}
