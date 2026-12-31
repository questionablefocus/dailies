import type { Ref } from "react";

import { ResultCard } from "~/components/ResultCard";

import { pluralise } from "../../../games/counts";
import { isOnPar, type TargetOutcome } from "../../../games/target/outcome";
import type { TryRecord } from "../../../games/target/steps";
import { targetUi } from "./ui";
import { WorkingLines } from "./WorkingLines";

/** A finished play, which is always solved: the player's own solution, against par. */
export function ResultPanel({
  outcome,
  solution,
  headingRef,
}: {
  outcome: TargetOutcome & { solved: true };
  /** The try that made the target, worked through. */
  solution: TryRecord;
  /** The heading, which the game focuses on a solve so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const onPar = isOnPar(outcome);
  return (
    <ResultCard
      theme={targetUi.theme}
      heading={onPar ? "Solved, on par!" : "Solved!"}
      headingRef={headingRef}
      className="space-y-3 p-4"
    >
      <p>
        {`With ${pluralise(outcome.numbersUsed, "number")}`}
        {onPar ? "." : `: par is ${outcome.par}.`}
      </p>
      <WorkingLines label="Your solution" record={solution} />
    </ResultCard>
  );
}
