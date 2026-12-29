import type { KeyboardEvent } from "react";

import { GameButton } from "~/components/GameButton";

import { type Board, cellState, type CellState, type LineSum } from "../../../games/sum-strike/board";
import { type ByLine, type Cell, GRID_SIZE, type SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { CELL_STATE_LABELS } from "./feedback";

/**
 * The 7×7 grid with each row's target on its right and each column's underneath, a tick once a line meets its target.
 * Arrow keys move between cells.
 */
export function Grid({
  puzzle,
  board,
  lineSums,
  locked,
  onTap,
}: {
  puzzle: SumStrikePuzzle;
  board: Board;
  lineSums: ByLine<LineSum>;
  /** True once the board takes no more taps: solved, or out of lives. */
  locked: boolean;
  onTap: (cell: Cell) => void;
}) {
  return (
    <table aria-label="Grid" className="mx-auto border-separate border-spacing-1">
      <tbody>
        {puzzle.grid.map((digits, row) => (
          // oxlint-disable-next-line react/no-array-index-key -- rows never move
          <tr key={row}>
            {digits.map((digit, column) => (
              // oxlint-disable-next-line react/no-array-index-key -- cells never move
              <td key={column}>
                <GameButton
                  data-cell={`${row},${column}`}
                  aria-label={cellLabel(digit, [row, column], cellState(board, [row, column]))}
                  disabled={locked}
                  onClick={() => onTap([row, column])}
                  onKeyDown={moveFocusWithArrows}
                  className={`h-10 w-10 text-xl font-semibold tabular-nums sm:h-12 sm:w-12 ${CELL_STYLES[cellState(board, [row, column])]}`}
                >
                  {digit}
                </GameButton>
              </td>
            ))}
            <LineTarget label={`Row ${row + 1}`} line={lineSums.rows[row]!} />
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          {lineSums.columns.map((line, column) => (
            // oxlint-disable-next-line react/no-array-index-key -- columns never move
            <LineTarget key={column} label={`Column ${column + 1}`} line={line} />
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

const CELL_STYLES: Record<CellState, string> = {
  open: "rounded-md bg-white text-stone-900 shadow-sm",
  struck: "rounded-md bg-stone-100 text-stone-300 line-through",
  circled: "rounded-full bg-white text-rose-800 ring-2 ring-rose-600",
  kept: "rounded-full bg-stone-200 text-stone-900 ring-2 ring-stone-700",
};

function LineTarget({ label, line }: { label: string; line: LineSum }) {
  const status = line.complete ? "complete" : `${line.sum} so far`;
  return (
    <td
      aria-label={`${label} target ${line.target}, ${status}`}
      className={`h-10 w-10 text-center text-sm font-bold tabular-nums sm:h-12 sm:w-12 ${
        line.complete ? "text-emerald-700" : "text-stone-500"
      }`}
    >
      {line.target}
      {line.complete && <span aria-hidden="true">✓</span>}
    </td>
  );
}

function cellLabel(digit: number, [row, column]: Cell, state: CellState): string {
  const position = `row ${row + 1}, column ${column + 1}`;
  return [String(digit), position, CELL_STATE_LABELS[state]].filter(Boolean).join(", ");
}

const ARROW_STEPS: Record<string, Cell> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Arrow keys move focus to the neighbouring cell, stopping at the grid's edges. */
function moveFocusWithArrows(event: KeyboardEvent<HTMLButtonElement>) {
  const step = ARROW_STEPS[event.key];
  const [row, column] = (event.currentTarget.dataset.cell ?? "").split(",").map(Number);
  if (!step || row === undefined || column === undefined) return;
  event.preventDefault();
  const next: Cell = [clamp(row + step[0]), clamp(column + step[1])];
  event.currentTarget
    .closest("table")
    ?.querySelector<HTMLButtonElement>(`[data-cell="${next[0]},${next[1]}"]`)
    ?.focus();
}

function clamp(index: number): number {
  return Math.min(GRID_SIZE - 1, Math.max(0, index));
}
