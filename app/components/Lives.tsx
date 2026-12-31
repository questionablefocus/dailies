import { LIVES } from "../../games/lives";

/**
 * Hearts for the lives left in this attempt, filled for each life left in the game's colour (`heartClassName`, fill and
 * text), read out as "2 of 3 lives left".
 */
export function Lives({ left, heartClassName }: { left: number; heartClassName: string }) {
  return (
    <p className="flex justify-center gap-1.5">
      {Array.from({ length: LIVES }, (_, life) => (
        // oxlint-disable-next-line react/no-array-index-key -- the hearts never move
        <Heart key={life} filledClassName={life < left ? heartClassName : undefined} />
      ))}
      <span className="sr-only">{`${left} of ${LIVES} lives left`}</span>
    </p>
  );
}

function Heart({ filledClassName }: { filledClassName: string | undefined }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-7 ${filledClassName ?? "fill-none text-stone-500"}`}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
    </svg>
  );
}
