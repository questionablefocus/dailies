import { MAX_TARGET, MIN_TARGET, NUMBER_COUNT } from "../../../games/target/puzzle";

/** Target's rules in brief: combining numbers, solving and par. */
export function TargetRules() {
  return (
    <>
      <p>
        Make the target, a number from {MIN_TARGET} to {MAX_TARGET}, from the {NUMBER_COUNT} numbers you're given.
      </p>
      <h3 className="mt-4 font-semibold">Combining numbers</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Pick two numbers and + − × or ÷ to make a new number, which replaces them.</li>
        <li>Every result must be a positive whole number, so you can only divide exactly.</li>
        <li>Each number can be used once, and you don't have to use them all.</li>
      </ul>
      <h3 className="mt-4 font-semibold">Solving</h3>
      <p className="mt-1">
        Undo a step or reset and start again as often as you like. Make the target to solve the puzzle. There's no time
        limit.
      </p>
      <h3 className="mt-4 font-semibold">Par</h3>
      <p className="mt-1">Par is the fewest numbers that make the target. Solve it with that many to finish on par.</p>
      <p className="mt-4">There's a new puzzle every day.</p>
    </>
  );
}
