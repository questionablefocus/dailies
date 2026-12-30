import { type Ref, useImperativeHandle } from "react";

import { GameButton } from "~/components/GameButton";
import { type GridPosition, type RovingCellProps, useRovingGrid } from "~/components/roving-grid";

import { type Board, notesAt } from "../../../games/sudoku/board";
import {
  boxOf,
  type Cell,
  columnOf,
  givenAt,
  GRID_SIZE,
  type PublicSudokuPuzzle,
  rowOf,
} from "../../../games/sudoku/puzzle";

/** What the game can ask of the grid: to take focus, on the selected cell. */
export interface GridHandle {
  focus(): void;
}

const ROWS = Array.from({ length: GRID_SIZE }, (_, row) => row);

/**
 * The 9×9 grid, its 3×3 boxes marked by thicker lines. The selected cell is the grid's one tab stop, so the grid is
 * one stop for Tab; tapping a cell selects it, and arrow keys pressed in the grid move the selection and focus.
 */
export function Grid({
  ref,
  puzzle,
  board,
  clashes,
  selected,
  locked,
  onSelect,
}: {
  ref?: Ref<GridHandle>;
  puzzle: PublicSudokuPuzzle;
  board: Board;
  /** For each cell, whether its digit clashes with another in its row, column or box. */
  clashes: readonly boolean[];
  selected: Cell;
  /** True once the grid takes no more moves: solved, or out of moves. */
  locked: boolean;
  onSelect: (cell: Cell) => void;
}) {
  const { container, cellProps, focusSelected } = useRovingGrid<HTMLTableElement>({
    size: GRID_SIZE,
    selected: positionOf(selected),
    onSelect: ([row, column]) => onSelect(row * GRID_SIZE + column),
  });
  useImperativeHandle(ref, () => ({ focus: focusSelected }));

  return (
    <table ref={container} aria-label="Grid" className="mx-auto border-collapse border-2 border-stone-800">
      <tbody>
        {ROWS.map((row) => (
          <tr key={row}>
            {ROWS.map((column) => {
              const cell = row * GRID_SIZE + column;
              return (
                <td key={column} className={`p-0 ${boxEdges(row, column)}`}>
                  <CellButton
                    cell={cell}
                    rovingProps={cellProps([row, column])}
                    given={givenAt(puzzle, cell) !== 0}
                    digit={board.digits[cell]!}
                    notes={notesAt(board, cell)}
                    clashes={clashes[cell]!}
                    highlight={highlightOf(board, cell, selected)}
                    locked={locked}
                    onSelect={onSelect}
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function positionOf(cell: Cell): GridPosition {
  return [rowOf(cell), columnOf(cell)];
}

/** How a cell stands against the selected one: the selection itself, sharing its digit or a unit, or neither. */
type Highlight = "selected" | "same-digit" | "peer" | "none";

function highlightOf(board: Board, cell: Cell, selected: Cell): Highlight {
  if (cell === selected) return "selected";
  const digit = board.digits[cell];
  if (digit !== 0 && digit === board.digits[selected]) return "same-digit";
  const isPeer =
    rowOf(cell) === rowOf(selected) || columnOf(cell) === columnOf(selected) || boxOf(cell) === boxOf(selected);
  return isPeer ? "peer" : "none";
}

const HIGHLIGHT_STYLES: Record<Highlight, string> = {
  selected: "bg-sky-200",
  "same-digit": "bg-sky-100",
  peer: "bg-sky-50",
  none: "bg-white",
};

/** Thin lines between cells, thick ones between boxes (the table's own border is the outer edge). */
function boxEdges(row: number, column: number): string {
  const right =
    column === GRID_SIZE - 1 ? "" : column % 3 === 2 ? "border-r-2 border-r-stone-800" : "border-r border-r-stone-300";
  const bottom =
    row === GRID_SIZE - 1 ? "" : row % 3 === 2 ? "border-b-2 border-b-stone-800" : "border-b border-b-stone-300";
  return `${right} ${bottom}`;
}

/**
 * Every cell is the same square, 36 px, or smaller on a narrow phone so that 9 of them and the 14 px of lines fit the
 * game's column (the game is a size container, so `cqw` is the column's width); 48 px from the `sm` breakpoint.
 */
const SQUARE_SIZE = "size-[min(2.25rem,calc((100cqw_-_16px)/9))] sm:size-12";

function CellButton({
  cell,
  rovingProps,
  given,
  digit,
  notes,
  clashes,
  highlight,
  locked,
  onSelect,
}: {
  cell: Cell;
  /** The grid's tab stop and arrow keys, from `useRovingGrid`. */
  rovingProps: RovingCellProps;
  given: boolean;
  digit: number;
  notes: readonly number[];
  clashes: boolean;
  highlight: Highlight;
  locked: boolean;
  onSelect: (cell: Cell) => void;
}) {
  const digitColour = clashes ? "text-red-700" : given ? "text-stone-900" : "text-sky-800";
  return (
    <GameButton
      {...rovingProps}
      aria-label={cellLabel(cell, given, digit, notes, clashes)}
      disabled={locked}
      onClick={() => onSelect(cell)}
      className={`relative flex ${SQUARE_SIZE} items-center justify-center tabular-nums outline-offset-[-3px] ${
        clashes ? "bg-red-100" : HIGHLIGHT_STYLES[highlight]
      } ${highlight === "selected" ? "ring-2 ring-sky-600 ring-inset" : ""}`}
    >
      {digit !== 0 ? (
        <span
          aria-hidden="true"
          className={`text-xl sm:text-2xl ${given ? "font-bold" : "font-medium"} ${digitColour}`}
        >
          {digit}
        </span>
      ) : (
        <Notes notes={notes} />
      )}
    </GameButton>
  );
}

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** A cell's notes, each digit in its own place of a 3×3 grid, as players pencil them. */
function Notes({ notes }: { notes: readonly number[] }) {
  if (notes.length === 0) return null;
  return (
    <span
      aria-hidden="true"
      className="grid h-full w-full grid-cols-3 p-px text-[10px] leading-none text-stone-600 sm:text-xs"
    >
      {NOTE_DIGITS.map((digit) => (
        <span key={digit} className="flex items-center justify-center">
          {notes.includes(digit) ? digit : ""}
        </span>
      ))}
    </span>
  );
}

/** How a cell is read out: its digit (or notes), whether it's given, where it is, and whether it clashes. */
function cellLabel(cell: Cell, given: boolean, digit: number, notes: readonly number[], clashes: boolean): string {
  const content =
    digit !== 0 ? `${digit}${given ? ", given" : ""}` : notes.length > 0 ? `empty, notes ${notes.join(" ")}` : "empty";
  const position = `row ${rowOf(cell) + 1}, column ${columnOf(cell) + 1}`;
  return [content, position, clashes ? "clashes" : ""].filter(Boolean).join(", ");
}
