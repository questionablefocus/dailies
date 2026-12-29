import { type Ref, useRef, useState } from "react";

import { GameButton } from "~/components/GameButton";

import { type Board, cellState, type CellState, type LineSum } from "../../../games/sum-strike/board";
import { type ByLine, type Cell, GRID_SIZE, type SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { CELL_STATE_LABELS } from "./feedback";

/**
 * The 7×7 grid with each row's target on its right and each column's underneath, a tick once a line meets its target.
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
  ref?: Ref<HTMLTableElement>;
  puzzle: SumStrikePuzzle;
  board: Board;
  lineSums: ByLine<LineSum>;
  /** True once the grid takes no more taps: solved, or out of lives. */
  locked: boolean;
  onTap: (cell: Cell) => void;
}) {
  const { tabStop, setTabStop, cellRef, moveFocus } = useRovingFocus();
  return (
    <table ref={ref} aria-label="Grid" className="mx-auto border-separate border-spacing-1">
      <tbody>
        {puzzle.grid.map((digits, row) => (
          // oxlint-disable-next-line react/no-array-index-key -- rows never move
          <tr key={row}>
            {digits.map((digit, column) => (
              // oxlint-disable-next-line react/no-array-index-key -- cells never move
              <td key={column}>
                <CellButton
                  ref={cellRef([row, column])}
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

const ARROW_STEPS: Record<string, Cell> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** One cell takes Tab focus (the last one focused); arrow keys move focus between cells, stopping at the edges. */
function useRovingFocus() {
  const [tabStop, setTabStop] = useState<Cell>([0, 0]);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  function cellRef([row, column]: Cell) {
    return (button: HTMLButtonElement | null) => {
      if (button) buttons.current.set(`${row},${column}`, button);
      else buttons.current.delete(`${row},${column}`);
    };
  }

  function moveFocus([row, column]: Cell, key: string): boolean {
    const step = ARROW_STEPS[key];
    if (!step) return false;
    const next: Cell = [clamp(row + step[0]), clamp(column + step[1])];
    setTabStop(next);
    buttons.current.get(`${next[0]},${next[1]}`)?.focus();
    return true;
  }

  return { tabStop, setTabStop, cellRef, moveFocus };
}

const CELL_STYLES: Record<CellState, string> = {
  open: "rounded-md bg-white text-stone-900 shadow-sm",
  struck: "rounded-md bg-stone-100 text-stone-300 line-through",
  circled: "rounded-full bg-white text-rose-800 ring-2 ring-rose-600",
  kept: "rounded-full bg-stone-200 text-stone-900 ring-2 ring-stone-700",
};

function CellButton({
  ref,
  digit,
  cell,
  state,
  isTabStop,
  locked,
  onTap,
  onFocus,
  onArrow,
}: {
  ref: Ref<HTMLButtonElement>;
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
      ref={ref}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={cellLabel(digit, cell, state)}
      disabled={locked}
      onClick={() => onTap(cell)}
      onFocus={() => onFocus(cell)}
      onKeyDown={(event) => {
        if (onArrow(cell, event.key)) event.preventDefault();
      }}
      className={`h-10 w-10 text-xl font-semibold tabular-nums sm:h-12 sm:w-12 ${CELL_STYLES[state]}`}
    >
      {digit}
    </GameButton>
  );
}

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

function clamp(index: number): number {
  return Math.min(GRID_SIZE - 1, Math.max(0, index));
}
