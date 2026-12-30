import { pluralise } from "~/components/numbers";

import { isOnPar, type TargetOutcome } from "../../../games/target/outcome";
import type { TryRecord } from "../../../games/target/steps";
import { WorkingLines } from "./WorkingLines";

/** A finished play, which is always solved: the player's own solution, against par. */
export function ResultPanel({
  outcome,
  solution,
}: {
  outcome: TargetOutcome & { solved: true };
  /** The try that made the target, worked through. */
  solution: TryRecord;
}) {
  const onPar = isOnPar(outcome);
  return (
    <section aria-label="Result" className="space-y-3 rounded-lg bg-indigo-50 p-4 text-indigo-950">
      <p className="text-xl font-bold">{onPar ? "Solved, on par!" : "Solved!"}</p>
      <p>
        {`With ${pluralise(outcome.numbersUsed, "number")}`}
        {onPar ? "." : `: par is ${outcome.par}.`}
      </p>
      <WorkingLines label="Your solution" record={solution} />
    </section>
  );
}
