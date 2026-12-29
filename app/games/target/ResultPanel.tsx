import { pluralise } from "~/components/numbers";

import { isOnPar, type TargetOutcome } from "../../../games/target/outcome";
import type { TargetPuzzle } from "../../../games/target/puzzle";
import { type TryRecord, workThrough } from "../../../games/target/steps";
import { WorkingLines } from "./WorkingLines";

/** A finished play: solved, with the player's solution, or revealed, with a par solution. */
export function ResultPanel({
  puzzle,
  outcome,
  lastTry,
}: {
  puzzle: TargetPuzzle;
  outcome: TargetOutcome;
  /** The play's last recorded try, worked through: the one that made the target, once solved. */
  lastTry: TryRecord;
}) {
  return outcome.solved ? <SolvedResult outcome={outcome} solution={lastTry} /> : <RevealedResult puzzle={puzzle} />;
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

function RevealedResult({ puzzle }: { puzzle: TargetPuzzle }) {
  return (
    <section aria-label="Result" className="space-y-3 rounded-lg bg-stone-100 p-4 text-stone-900">
      <p className="text-xl font-bold">Revealed</p>
      <p>{`One way to make ${puzzle.target} with ${pluralise(puzzle.par, "number")}:`}</p>
      <WorkingLines label="A solution" record={workThrough(puzzle, puzzle.solution)} />
    </section>
  );
}
