import type { Ref } from "react";

import { Lives } from "~/components/Lives";
import { pluralise } from "~/components/numbers";

import { livesLeft } from "../../../games/number-cross/board";
import { isMistakeFree, type NumberCrossOutcome } from "../../../games/number-cross/outcome";
import { numberCrossHearts } from "./ui";

/** A solved puzzle: whether it went without a mistake, the lives left in the solving attempt, and any restarts. */
export function ResultPanel({
  outcome,
  headingRef,
}: {
  outcome: NumberCrossOutcome;
  /** The heading, which the game focuses on a solve so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <section aria-label="Result" className="space-y-2 rounded-lg bg-orange-50 p-4 text-center text-orange-950">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold outline-none">
        {isMistakeFree(outcome) ? "Solved without a mistake!" : "Solved!"}
      </h2>
      <Lives left={livesLeft(outcome.mistakes)} heartClassName={numberCrossHearts} />
      {outcome.restarts > 0 && <p>{`After ${pluralise(outcome.restarts, "restart")}.`}</p>}
    </section>
  );
}
