import { pluralise } from "~/components/numbers";

import { isOnPar, type TargetOutcome } from "../../../games/target/outcome";
import type { TryRecord } from "../../../games/target/steps";
import { WorkingLines } from "./WorkingLines";

/** A finished play: solved, with the player's solution, or (revealed before Reveal was removed) unsolved. */
export function ResultPanel({
  outcome,
  lastTry,
}: {
  outcome: TargetOutcome;
  /** The play's last recorded try, worked through: the one that made the target, once solved. */
  lastTry: TryRecord;
}) {
  return outcome.solved ? <SolvedResult outcome={outcome} solution={lastTry} /> : <UnsolvedResult />;
}

function SolvedResult({ outcome, solution }: { outcome: TargetOutcome & { solved: true }; solution: TryRecord }) {
  const onPar = isOnPar(outcome);
  return (
    <section aria-label="Result" className="space-y-3 rounded-lg bg-indigo-50 p-4 text-indigo-950">
      <p className="text-xl font-bold">{onPar ? "Solved, on par!" : "Solved!"}</p>
      <p>
        {`In ${pluralise(outcome.tries, "try", "tries")} with ${pluralise(outcome.numbersUsed, "number")}`}
        {onPar ? "." : `: par is ${outcome.par}.`}
      </p>
      <WorkingLines label="Your solution" record={solution} />
    </section>
  );
}

/** Never shows a solution: only plays revealed before Reveal was removed finish unsolved. */
function UnsolvedResult() {
  return (
    <section aria-label="Result" className="rounded-lg bg-stone-100 p-4 text-stone-900">
      <p className="text-xl font-bold">Not solved</p>
    </section>
  );
}
