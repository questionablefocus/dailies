import { LIVES } from "../../../games/sum-strike/board";

/** Hearts for the lives left in this attempt, read out as "2 of 3 lives left". */
export function Lives({ left }: { left: number }) {
  return (
    <p className="text-2xl tracking-widest">
      <span aria-hidden="true">{"❤️".repeat(left) + "🤍".repeat(LIVES - left)}</span>
      <span className="sr-only">{`${left} of ${LIVES} lives left`}</span>
    </p>
  );
}
