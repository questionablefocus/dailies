import type { Ref } from "react";

import { Lives } from "~/components/Lives";
import { pluralise } from "~/components/numbers";

import { livesLeft } from "../../../games/sum-strike/board";
import { isMistakeFree, type SumStrikeOutcome } from "../../../games/sum-strike/outcome";
import { sumStrikeHearts } from "./ui";

/** A solved puzzle: whether it went without a mistake, the lives left in the solving attempt, and any restarts. */
export function ResultPanel({
  outcome,
  headingRef,
}: {
  outcome: SumStrikeOutcome;
  /** The heading, which the game focuses on a solve so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <section aria-label="Result" className="space-y-2 rounded-lg bg-violet-50 p-4 text-center text-violet-950">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold outline-none">
        {isMistakeFree(outcome) ? "Solved without a mistake!" : "Solved!"}
      </h2>
      <Lives left={livesLeft(outcome.mistakes)} heartClassName={sumStrikeHearts} />
      {outcome.restarts > 0 && <p>{`After ${pluralise(outcome.restarts, "restart")}.`}</p>}
    </section>
  );
}
