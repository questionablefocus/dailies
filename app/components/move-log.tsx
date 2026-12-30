import type { Ref } from "react";

/** Shown once a play has made every move a log can hold. */
export const MOVE_LIMIT_MESSAGE = "This puzzle has reached the move limit and can't be finished today";

/** The refusals every game with a move log shares, for the player: the log is full, or the puzzle is solved. */
export function moveLogRefusalMessage(reason: "too_many_moves" | "solved"): string {
  return reason === "solved" ? "Solved!" : MOVE_LIMIT_MESSAGE;
}

/** Says a play at the move limit can't be finished; the game focuses it when the limit is reached. */
export function MoveLimitNotice({ ref }: { ref?: Ref<HTMLParagraphElement> }) {
  return (
    <p ref={ref} tabIndex={-1} className="text-center text-stone-700 outline-none">
      {MOVE_LIMIT_MESSAGE}.
    </p>
  );
}
