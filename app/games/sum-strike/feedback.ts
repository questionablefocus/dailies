import { type CellState, LIVES, type MoveEffect } from "../../../games/sum-strike/board";
import type { SubmitMoveRefusal } from "../../../games/sum-strike/progress";

/** Why a move wasn't made, for the player. */
export function refusalMessage(reason: SubmitMoveRefusal): string {
  switch (reason) {
    case "cell_struck":
      return "That cell is already struck out";
    case "cell_circled":
      return "Uncircle it first to strike it out";
    case "not_circled":
      return "That cell isn't circled";
    case "fixed_circle":
      return "That cell stays: a mistake showed it's kept";
    case "out_of_lives":
      return "Out of lives: restart to try again";
    case "lives_left":
      return "You can restart once every life is lost";
    case "solved":
      return "Solved!";
    case "too_many_moves":
      return MOVE_LIMIT_MESSAGE;
  }
}

/** Shown once a play has made every move a log can hold. */
export const MOVE_LIMIT_MESSAGE = "This puzzle has reached the move limit and can't be finished today";

/** What a move did, for the player, when it's worth saying. */
export function effectMessage(effect: MoveEffect, livesLeft: number): string | undefined {
  if (effect === "mistake") {
    return livesLeft === 0 ? "That one stays. Out of lives: restart to try again" : `That one stays. ${livesLeft} left`;
  }
  if (effect === "restarted") return `A fresh start: ${LIVES} lives`;
  return undefined;
}

/** How a cell is read out to screen readers. */
export const CELL_STATE_LABELS: Record<CellState, string> = {
  open: "",
  struck: "struck out",
  circled: "circled",
  kept: "kept",
};
