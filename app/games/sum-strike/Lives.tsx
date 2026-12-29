import { LIVES } from "../../../games/sum-strike/board";
import { heartsFor } from "../../../games/sum-strike/outcome";

/** Hearts for the lives left in this attempt, read out as "2 of 3 lives left". */
export function Lives({ left }: { left: number }) {
  return (
    <p className="text-2xl tracking-widest">
      <span aria-hidden="true">{heartsFor(left)}</span>
      <span className="sr-only">{`${left} of ${LIVES} lives left`}</span>
    </p>
  );
}
