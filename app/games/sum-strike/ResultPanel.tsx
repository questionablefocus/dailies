import { pluralise } from "~/components/numbers";

import { isMistakeFree, livesLeftIn, type SumStrikeOutcome } from "../../../games/sum-strike/outcome";
import { Lives } from "./Lives";

/** A solved puzzle: whether it went without a mistake, the lives left in the solving attempt, and any restarts. */
export function ResultPanel({ outcome }: { outcome: SumStrikeOutcome }) {
  return (
    <section aria-label="Result" className="space-y-2 rounded-lg bg-rose-50 p-4 text-center text-rose-950">
      <p className="text-xl font-bold">{isMistakeFree(outcome) ? "Solved without a mistake!" : "Solved!"}</p>
      <Lives left={livesLeftIn(outcome)} />
      {outcome.restarts > 0 && <p>{`After ${pluralise(outcome.restarts, "restart")}.`}</p>}
    </section>
  );
}
