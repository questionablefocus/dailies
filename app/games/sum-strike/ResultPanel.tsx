import { useEffect, useRef } from "react";

import { pluralise } from "~/components/numbers";

import { isMistakeFree, livesLeftIn, type SumStrikeOutcome } from "../../../games/sum-strike/outcome";
import { Lives } from "./Lives";

/**
 * A solved puzzle: whether it went without a mistake, the lives left in the solving attempt, and any restarts. Its
 * heading takes focus, so the solve is announced and focus doesn't drop to the page as the grid locks.
 */
export function ResultPanel({ outcome }: { outcome: SumStrikeOutcome }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section aria-label="Result" className="space-y-2 rounded-lg bg-rose-50 p-4 text-center text-rose-950">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold outline-none">
        {isMistakeFree(outcome) ? "Solved without a mistake!" : "Solved!"}
      </h2>
      <Lives left={livesLeftIn(outcome)} />
      {outcome.restarts > 0 && <p>{`After ${pluralise(outcome.restarts, "restart")}.`}</p>}
    </section>
  );
}
