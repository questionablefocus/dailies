import { pluralise } from "~/components/numbers";

import type { SumStrikeOutcome } from "../../../games/sum-strike/outcome";
import { Lives } from "./Lives";

/** A solved puzzle: the lives left in the solving attempt and any restarts. */
export function ResultPanel({ outcome, livesLeft }: { outcome: SumStrikeOutcome; livesLeft: number }) {
  return (
    <section aria-label="Result" className="space-y-2 rounded-lg bg-rose-50 p-4 text-center text-rose-950">
      <p className="text-xl font-bold">{outcome.mistakes === 0 ? "Solved without a mistake!" : "Solved!"}</p>
      <Lives left={livesLeft} />
      {outcome.restarts > 0 && <p>{`After ${pluralise(outcome.restarts, "restart")}.`}</p>}
    </section>
  );
}
