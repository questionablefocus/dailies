import { type Ref, type RefObject, useImperativeHandle, useRef, useState } from "react";

import { GameButton } from "~/components/GameButton";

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
  const table = useRef<HTMLTableElement>(null);
  const { tabStop, setTabStop, moveFocus, focusTabStop } = useRovingFocus(table);
  useImperativeHandle(ref, () => ({ focus: focusTabStop }));
  return (
    <table ref={table} aria-label="Grid" className="mx-auto border-separate border-spacing-1">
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
                  isTabStop={tabStop[0] === row && tabStop[1] === column}
                  locked={locked}
                  onTap={onTap}
                  onFocus={setTabStop}
                  onArrow={moveFocus}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const ARROW_STEPS: Record<string, Cell> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** One cell takes Tab focus (the last one focused); arrow keys move focus between cells, stopping at the edges. */
function useRovingFocus(table: RefObject<HTMLTableElement | null>) {
  const [tabStop, setTabStop] = useState<Cell>([0, 0]);

  function focusCell([row, column]: Cell) {
    table.current?.querySelector<HTMLButtonElement>(`[data-cell="${row},${column}"]`)?.focus();
  }

  function moveFocus([row, column]: Cell, key: string): boolean {
    const step = ARROW_STEPS[key];
    if (!step) return false;
    const next: Cell = [clamp(row + step[0]), clamp(column + step[1])];
    setTabStop(next);
    focusCell(next);
    return true;
  }

  return { tabStop, setTabStop, moveFocus, focusTabStop: () => focusCell(tabStop) };
}

/** Every cell and target is the same square, so the grid's columns and rows line up. */
const SQUARE_SIZE = "h-10 w-10 sm:h-12 sm:w-12";

/** How a cell is read out to screen readers. */
const CELL_STATE_LABELS: Record<CellState, string> = {
  open: "",
  struck: "struck out",
  circled: "circled",
  kept: "kept",
};

const CELL_STYLES: Record<CellState, string> = {
  open: "rounded-md bg-white text-stone-900 shadow-sm",
  struck: "rounded-md bg-stone-100 text-stone-300 line-through",
  circled: "rounded-full bg-white text-rose-800 ring-2 ring-rose-600",
  kept: "rounded-full bg-stone-200 text-stone-900 ring-2 ring-stone-700",
};

function CellButton({
  digit,
  cell,
  state,
  isTabStop,
  locked,
  onTap,
  onFocus,
  onArrow,
}: {
  digit: number;
  cell: Cell;
  state: CellState;
  isTabStop: boolean;
  locked: boolean;
  onTap: (cell: Cell) => void;
  onFocus: (cell: Cell) => void;
  /** Moves focus for an arrow key, returning whether the key was one. */
  onArrow: (cell: Cell, key: string) => boolean;
}) {
  return (
    <GameButton
      data-cell={`${cell[0]},${cell[1]}`}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={cellLabel(digit, cell, state)}
      disabled={locked}
      onClick={() => onTap(cell)}
      onFocus={() => onFocus(cell)}
      onKeyDown={(event) => {
        if (onArrow(cell, event.key)) event.preventDefault();
      }}
      className={`${SQUARE_SIZE} text-xl font-semibold tabular-nums ${CELL_STYLES[state]}`}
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

function clamp(index: number): number {
  return Math.min(GRID_SIZE - 1, Math.max(0, index));
}
