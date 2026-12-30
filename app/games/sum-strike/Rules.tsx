import { LIVES } from "../../../games/sum-strike/board";
import { GRID_SIZE } from "../../../games/sum-strike/puzzle";

/** Strikeout's rules in brief: striking out, circling, lives and restarting. */
export function SumStrikeRules() {
  return (
    <>
      <p>
        Strike out digits in the {GRID_SIZE}×{GRID_SIZE} grid so the digits left in every row and every column add up to
        its target: each row's is on its left and each column's above it. There is exactly one way to do it.
      </p>
      <h3 className="mt-4 font-semibold">Striking and circling</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>In Strike out mode, tap a digit to strike it out.</li>
        <li>In Circle mode, tap a digit to circle one you're sure stays, and tap it again to uncircle it.</li>
        <li>A row or column gets a tick once it adds up to its target.</li>
      </ul>
      <h3 className="mt-4 font-semibold">Lives</h3>
      <p className="mt-1">
        You have {LIVES} lives. Strike out a digit that stays and it isn't struck: it gets a fixed circle and you lose a
        life. Lose every life and you can restart with a clear grid.
      </p>
      <p className="mt-4">There's a new puzzle every day.</p>
    </>
  );
}
