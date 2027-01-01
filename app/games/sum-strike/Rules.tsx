import { LIVES } from "../../../games/sum-strike/board";
import { GRID_SIZE } from "../../../games/sum-strike/puzzle";

/** Sum Strike's rules in brief: striking out, circling, lives and restarting. */
export function SumStrikeRules() {
  return (
    <>
      <p>
        Strike out numbers in the {GRID_SIZE}×{GRID_SIZE} grid until each row and column adds up to its target. There is
        only one answer.
      </p>
      <h3 className="mt-4 font-semibold">Striking and circling</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Tap a number to strike it out.</li>
        <li>Sure a number stays in? Switch to Circle and tap it. Tap it again to uncircle it.</li>
        <li>A target gets a tick when its row or column adds up.</li>
      </ul>
      <h3 className="mt-4 font-semibold">Lives</h3>
      <p className="mt-1">
        You have {LIVES} lives. Striking out a number that should stay in costs a life, and the number is circled for
        you. Out of lives? Restart with a clear grid.
      </p>
    </>
  );
}
