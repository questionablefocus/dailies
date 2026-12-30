import { LIVES } from "../../../games/sum-strike/board";
import { GRID_SIZE } from "../../../games/sum-strike/puzzle";

/** Sum Strike's rules in brief: striking out, circling, lives and restarting. */
export function SumStrikeRules() {
  return (
    <>
      <p>
        Strike out numbers in the {GRID_SIZE}×{GRID_SIZE} grid until each row and column adds up to its target. Row
        targets are on the left and column targets are on top. There is only one answer.
      </p>
      <h3 className="mt-4 font-semibold">Striking and circling</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Tap a number to strike it out.</li>
        <li>
          Sure a number stays in? Press the Strike out / Circle switch to change to Circle mode, then tap the number to
          circle it. Tap it again to uncircle it.
        </li>
        <li>A target gets a tick when its row or column adds up.</li>
      </ul>
      <h3 className="mt-4 font-semibold">Lives</h3>
      <p className="mt-1">
        You have {LIVES} lives. If you strike out a number that should stay in, you lose a life. The number stays in and
        is circled for you. Out of lives? Restart to try again with a clear grid.
      </p>
      <p className="mt-4">There's a new puzzle every day.</p>
    </>
  );
}
