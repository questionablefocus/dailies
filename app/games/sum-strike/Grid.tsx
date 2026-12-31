import { type Ref, useImperativeHandle, useState } from "react";

import { GameButton } from "~/components/GameButton";
import { type RovingCellProps, useRovingGrid } from "~/components/roving-grid";

import { type Board, cellState, type CellState, type LineSum } from "../../../games/sum-strike/board";
import { type ByLine, type Cell, GRID_SIZE, type SumStrikePuzzle } from "../../../games/sum-strike/puzzle";

/** What the game can ask of the grid: to take focus, on the cell that takes Tab focus. */
export interface GridHandle {
  focus(): void;
}

/**
 * The 7×7 grid with each row's target on its left and each column's above it, a tick once a line meets its target.
 * The grid is one tab stop: arrow keys move between its cells, and Tab moves on past it.
 */
export function Grid({
  ref,
  puzzle,
  board,
  lineSums,
  locked,
  onTap,
}: {
  ref?: Ref<GridHandle>;
  puzzle: SumStrikePuzzle;
  board: Board;
  lineSums: ByLine<LineSum>;
  /** True once the grid takes no more taps: solved, or out of lives. */
  locked: boolean;
  onTap: (cell: Cell) => void;
}) {
  const [tabStop, setTabStop] = useState<Cell>([0, 0]);
  const { container, cellProps, focusSelected } = useRovingGrid<HTMLTableElement>({
    size: GRID_SIZE,
    selected: tabStop,
    onSelect: setTabStop,
  });
  useImperativeHandle(ref, () => ({ focus: focusSelected }));
  return (
    <table ref={container} aria-label="Grid" className="mx-auto border-separate border-spacing-1">
      <thead>
        <tr>
          {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the empty corner above the row targets */}
          <td />
          {lineSums.columns.map((line, column) => (
            // oxlint-disable-next-line react/no-array-index-key -- columns never move
            <LineTarget key={column} scope="col" label={`Column ${column + 1}`} line={line} />
          ))}
        </tr>
      </thead>
      <tbody>
        {puzzle.grid.map((digits, row) => (
          // oxlint-disable-next-line react/no-array-index-key -- rows never move
          <tr key={row}>
            <LineTarget scope="row" label={`Row ${row + 1}`} line={lineSums.rows[row]!} />
            {digits.map((digit, column) => (
              // oxlint-disable-next-line react/no-array-index-key -- cells never move
              <td key={column}>
                <CellButton
                  digit={digit}
                  cell={[row, column]}
                  state={cellState(board, [row, column])}
                  rovingProps={cellProps([row, column])}
                  locked={locked}
                  onTap={onTap}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Every cell and target is the same square, so the grid's columns and rows line up. */
const SQUARE_SIZE = "size-[min(2.5rem,calc((100cqw_-_56px)/7))] sm:size-12";

/** How a cell is read out to screen readers. */
const CELL_STATE_LABELS: Record<CellState, string> = {
  open: "",
  struck: "struck out",
  circled: "circled",
  kept: "kept",
};

/**
 * A player's own circle is an outline and a circle fixed by a mistake is a filled disc, as hearts are filled for lives
 * left, so the two differ by shape and not only by colour.
 */
const CELL_STYLES: Record<CellState, string> = {
  open: "rounded-md bg-white font-semibold text-stone-900 shadow-sm",
  struck: "rounded-md bg-stone-100 font-normal text-stone-600 line-through decoration-2",
  circled: "rounded-full bg-white font-semibold text-violet-800 ring-2 ring-violet-600",
  kept: "rounded-full bg-amber-700 font-semibold text-white",
};

function CellButton({
  digit,
  cell,
  state,
  rovingProps,
  locked,
  onTap,
}: {
  digit: number;
  cell: Cell;
  state: CellState;
  /** The grid's tab stop and arrow keys, from `useRovingGrid`. */
  rovingProps: RovingCellProps;
  locked: boolean;
  onTap: (cell: Cell) => void;
}) {
  return (
    <GameButton
      {...rovingProps}
      aria-label={cellLabel(digit, cell, state)}
      disabled={locked}
      onClick={() => onTap(cell)}
      className={`${SQUARE_SIZE} text-xl tabular-nums ${CELL_STYLES[state]}`}
    >
      {digit}
    </GameButton>
  );
}

/**
 * A row's or column's target, heading its line. The tick sits in a corner, out of the flow, so a line meeting its
 * target never changes the target's width or moves the grid under the player's finger.
 */
function LineTarget({ scope, label, line }: { scope: "row" | "col"; label: string; line: LineSum }) {
  const status = line.complete ? "complete" : `${line.sum} so far`;
  return (
    <th
      scope={scope}
      aria-label={`${label} target ${line.target}, ${status}`}
      className={`relative ${SQUARE_SIZE} text-center text-sm font-bold tabular-nums ${
        line.complete ? "text-emerald-700" : "text-stone-500"
      }`}
    >
      {line.target}
      {line.complete && (
        <span aria-hidden="true" className="absolute top-0 right-0.5 text-xs leading-none">
          ✓
        </span>
      )}
    </th>
  );
}

function cellLabel(digit: number, [row, column]: Cell, state: CellState): string {
  const position = `row ${row + 1}, column ${column + 1}`;
  return [String(digit), position, CELL_STATE_LABELS[state]].filter(Boolean).join(", ");
}
