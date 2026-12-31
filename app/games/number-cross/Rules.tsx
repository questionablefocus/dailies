import { LIVES } from "../../../games/number-cross/board";

/** Number Cross's rules in brief: the sums, placing numbers, lives and the size through the week. */
export function NumberCrossRules() {
  return (
    <>
      <p>
        Fill in the missing numbers so every sum in the grid is true. Each sum reads across or down: a number, then +,
        −, × or ÷, another number, =, and the result. There's one sign in each sum, so the order you work it out in
        doesn't matter.
      </p>
      <p className="mt-2">
        Every number is a whole number from 1 to 99, and any of them can be missing, results too. The numbers to place
        are below the grid, exactly the ones that are missing. There's only one answer.
      </p>
      <h3 className="mt-4 font-semibold">Placing numbers</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Tap an empty square, then a number, or a number, then a square.</li>
        <li>On a keyboard, move with the arrow keys, type the number and press Enter.</li>
        <li>A sum's signs turn green once all its numbers are in.</li>
      </ul>
      <h3 className="mt-4 font-semibold">Lives</h3>
      <p className="mt-1">
        You have {LIVES} lives. A number that doesn't go in a square costs a life and isn't placed. It's crossed out for
        that square, so it can't cost you twice. Numbers you place are always right, so they stay. Out of lives? Restart
        to try again with a clear grid.
      </p>
      <p className="mt-4">
        There's a new puzzle every day: small on Monday and Tuesday, medium from Wednesday to Friday, and large at the
        weekend.
      </p>
    </>
  );
}
