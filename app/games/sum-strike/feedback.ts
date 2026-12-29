import type { CellState, MoveEffect, MoveRefusal } from "../../../games/sum-strike/board";

/** Why a move wasn't made, for the player. */
export function refusalMessage(reason: MoveRefusal | "too_many_moves"): string {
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
      return "That's the most moves a puzzle can take";
  }
}

/** What a move did, for the player, when it's worth saying. */
export function effectMessage(effect: MoveEffect, livesLeft: number): string | undefined {
  if (effect === "mistake") {
    return livesLeft === 0 ? "That one stays. Out of lives: restart to try again" : `That one stays. ${livesLeft} left`;
  }
  if (effect === "restarted") return "A fresh start: three lives";
  return undefined;
}

/** How a cell is read out to screen readers. */
export const CELL_STATE_LABELS: Record<CellState, string> = {
  open: "",
  struck: "struck out",
  circled: "circled",
  kept: "kept",
};
