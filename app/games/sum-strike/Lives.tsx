import { LIVES } from "../../../games/sum-strike/board";

/** Hearts for the lives left in this attempt, filled for each life left, read out as "2 of 3 lives left". */
export function Lives({ left }: { left: number }) {
  return (
    <p className="flex gap-1.5">
      {Array.from({ length: LIVES }, (_, life) => (
        // oxlint-disable-next-line react/no-array-index-key -- the hearts never move
        <Heart key={life} filled={life < left} />
      ))}
      <span className="sr-only">{`${left} of ${LIVES} lives left`}</span>
    </p>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-7 ${filled ? "fill-violet-700 text-violet-700" : "fill-none text-stone-500"}`}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
    </svg>
  );
}
