import { pluralise } from "~/components/numbers";

import { isOnPar, type TargetOutcome } from "../../../games/target/outcome";
import type { TargetPuzzle } from "../../../games/target/puzzle";
import type { Step } from "../../../games/target/steps";
import { workThrough } from "./working";
import { WorkingLines } from "./WorkingLines";

/** A finished play: solved, with the player's solution and how it did against par, or revealed, with a par solution. */
export function ResultPanel({
  puzzle,
  outcome,
  lastTry,
}: {
  puzzle: TargetPuzzle;
  outcome: TargetOutcome;
  /** The play's last recorded try: the one that made the target, once solved. */
  lastTry: readonly Step[] | undefined;
}) {
  if (outcome.solved && lastTry) {
    return (
      <section aria-label="Result" className="space-y-3 rounded-lg bg-indigo-50 p-4 text-indigo-950">
        <p className="text-xl font-bold">{isOnPar(outcome) ? "Solved, on par!" : "Solved!"}</p>
        <p>
          {`In ${pluralise(outcome.tries, "try", "tries")} with ${pluralise(outcome.numbersUsed, "number")}`}
          {isOnPar(outcome) ? "." : `: par is ${outcome.par}.`}
        </p>
        <WorkingLines label="Your solution" record={workThrough(puzzle, lastTry)} />
      </section>
    );
  }
  return (
    <section aria-label="Result" className="space-y-3 rounded-lg bg-stone-100 p-4 text-stone-900">
      <p className="text-xl font-bold">Revealed</p>
      <p>{`One way to make ${puzzle.target} with ${pluralise(puzzle.par, "number")}:`}</p>
      <WorkingLines label="A solution" record={workThrough(puzzle, puzzle.solution)} />
    </section>
  );
}
