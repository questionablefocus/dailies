import { type FocusEvent, type Ref, useImperativeHandle } from "react";

import { GameButton } from "~/components/GameButton";
import {
  type Direction,
  type GridPosition,
  type RovingCellProps,
  stepFrom,
  useRovingGrid,
} from "~/components/roving-grid";

import { type Board, isEquationComplete, isFilled } from "../../../games/number-cross/board";
import {
  blankIndexOf,
  type Cell,
  type Equation,
  equationsOf,
  equationsThrough,
  numberAt,
  type NumberCrossPuzzle,
  type Operator,
  type Size,
  symbolSquaresOf,
} from "../../../games/number-cross/puzzle";

/** What the game can ask of the grid: to take focus, on the square that takes Tab focus. */
export interface GridHandle {
  focus(): void;
}

/**
 * The grid of equations. Number squares are buttons and the grid is one tab stop: arrow keys move between number
 * squares, skipping operators and empty squares, and Tab moves on past it. Operators, `=` and empty squares are only
 * drawn: each number square's name reads out the equations it's in.
 */
export function Grid({
  ref,
  puzzle,
  board,
  chosen,
  typed,
  locked,
  onFocusCell,
  onTapCell,
  onFocusLeave,
}: {
  ref?: Ref<GridHandle>;
  puzzle: NumberCrossPuzzle;
  board: Board;
  /** The square the player has chosen, if any. */
  chosen: Cell | undefined;
  /** Digits typed for the chosen square, not placed yet. */
  typed: string;
  /** True once the grid takes no more moves: solved, out of lives or out of moves. */
  locked: boolean;
  onFocusCell: (cell: Cell) => void;
  onTapCell: (cell: Cell) => void;
  /** Focus has moved out of the grid. */
  onFocusLeave: () => void;
}) {
  const width = puzzle.grid.length;
  const isNumber = ([row, column]: GridPosition) => typeof puzzle.grid[row]?.[column] === "number";
  const { container, cellProps, focusSelected } = useRovingGrid<HTMLFieldSetElement>({
    size: width,
    selected: chosen ?? firstEmptyBlank(puzzle, board),
    onSelect: onFocusCell,
    step: (position, direction) => nextNumberSquare(position, direction, width, isNumber),
  });
  useImperativeHandle(ref, () => ({ focus: focusSelected }));
  const completeSymbols = new Set(
    equationsOf(puzzle)
      .filter((equation) => isEquationComplete(puzzle, board, equation))
      .flatMap(symbolSquaresOf)
      .map(String),
  );

  return (
    <fieldset
      ref={container}
      aria-label="Grid"
      className="mx-auto grid gap-0.5"
      style={{ gridTemplateColumns: `repeat(${width}, auto)` }}
    >
      {puzzle.grid.flatMap((squares, row) =>
        squares.map((square, column) => {
          const cell: Cell = [row, column];
          const key = `${row},${column}`;
          if (square === null) return <EmptySquare key={key} size={puzzle.size} />;
          if (typeof square !== "number") {
            return (
              <SymbolSquare key={key} symbol={square} size={puzzle.size} complete={completeSymbols.has(String(cell))} />
            );
          }
          const isChosen = chosen !== undefined && chosen[0] === row && chosen[1] === column;
          return (
            <NumberSquare
              key={key}
              puzzle={puzzle}
              board={board}
              cell={cell}
              chosen={isChosen}
              typed={isChosen ? typed : ""}
              rovingProps={cellProps(cell)}
              locked={locked}
              onTap={onTapCell}
              onBlur={(event) => {
                if (!container.current?.contains(event.relatedTarget)) onFocusLeave();
              }}
            />
          );
        }),
      )}
    </fieldset>
  );
}

/**
 * Every square is the same size, shrinking so the squares and their 2 px gaps fit the game's column (a size container,
 * so `cqw` is its width): at most 56 px for Small, 44 px for Medium and 34 px for Large.
 */
const SQUARE_SIZES: Record<Size, string> = {
  small: "size-[min(3.5rem,calc((100cqw_-_8px)/5))] text-2xl",
  medium: "size-[min(2.75rem,calc((100cqw_-_12px)/7))] text-xl",
  large: "size-[min(2.125rem,calc((100cqw_-_16px)/9))] text-lg",
};

const SYMBOLS: Record<Operator | "=", string> = { "+": "+", "-": "−", "*": "×", "/": "÷", "=": "=" };

/** A square outside every equation: bare background, drawn only. */
function EmptySquare({ size }: { size: Size }) {
  return <div aria-hidden="true" className={SQUARE_SIZES[size]} />;
}

/**
 * An operator or `=`: drawn only, boxed like the numbers so each equation reads as one strip of squares, and green once
 * its equation is complete.
 */
function SymbolSquare({ symbol, size, complete }: { symbol: Operator | "="; size: Size; complete: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`flex ${SQUARE_SIZES[size]} items-center justify-center rounded-md border border-stone-300 bg-stone-100 font-semibold ${
        complete ? "text-emerald-700" : "text-stone-600"
      }`}
    >
      {SYMBOLS[symbol]}
    </div>
  );
}

function NumberSquare({
  puzzle,
  board,
  cell,
  chosen,
  typed,
  rovingProps,
  locked,
  onTap,
  onBlur,
}: {
  puzzle: NumberCrossPuzzle;
  board: Board;
  cell: Cell;
  chosen: boolean;
  typed: string;
  rovingProps: RovingCellProps;
  locked: boolean;
  onTap: (cell: Cell) => void;
  onBlur: (event: FocusEvent<HTMLButtonElement>) => void;
}) {
  const blank = blankIndexOf(puzzle, cell) !== undefined;
  const filled = isFilled(puzzle, board, cell);
  const number = numberAt(puzzle, cell);
  const style = !blank
    ? "border border-stone-400 bg-white font-bold text-stone-900 shadow-sm"
    : filled
      ? "border border-lime-600 bg-lime-50 font-semibold text-lime-800 shadow-sm"
      : "border-2 border-dashed border-lime-700 bg-white text-stone-500";
  return (
    <GameButton
      {...rovingProps}
      aria-label={squareLabel(puzzle, board, cell, typed)}
      disabled={locked}
      onClick={() => onTap(cell)}
      onBlur={onBlur}
      className={`flex ${SQUARE_SIZES[puzzle.size]} items-center justify-center rounded-md tabular-nums outline-offset-2 ${style} ${
        chosen ? "ring-2 ring-lime-700" : ""
      }`}
    >
      {filled ? number : typed}
    </GameButton>
  );
}

/** The first empty blank in reading order, which takes Tab focus until a square is chosen; else the first blank. */
function firstEmptyBlank(puzzle: NumberCrossPuzzle, board: Board): Cell {
  const inReadingOrder = puzzle.blanks.toSorted(([rowA, columnA], [rowB, columnB]) => rowA - rowB || columnA - columnB);
  return inReadingOrder.find((cell) => !isFilled(puzzle, board, cell)) ?? inReadingOrder[0]!;
}

/** The next number square from a position in a direction, or the position itself if there's none that way. */
function nextNumberSquare(
  position: GridPosition,
  direction: Direction,
  width: number,
  isNumber: (position: GridPosition) => boolean,
): GridPosition {
  for (let from = position; ;) {
    const next = stepFrom(from, direction, width);
    if (next[0] === from[0] && next[1] === from[1]) return position;
    if (isNumber(next)) return next;
    from = next;
  }
}

/**
 * How a number square is read out: where it is, its number (and whether the player placed it) or that it's empty, then
 * the equations it's in as the player sees them, with "?" for numbers not placed yet, such as "Row 3, column 1, empty,
 * in ? + ? = 76 and ? + 24 = ?".
 */
function squareLabel(puzzle: NumberCrossPuzzle, board: Board, cell: Cell, typed: string): string {
  const number = numberAt(puzzle, cell);
  const blank = blankIndexOf(puzzle, cell) !== undefined;
  const content = !isFilled(puzzle, board, cell)
    ? typed
      ? `empty, ${typed} typed`
      : "empty"
    : blank
      ? `${number}, placed`
      : String(number);
  const equations = equationsThrough(puzzle, cell).map((equation) => equationText(puzzle, board, equation));
  return `Row ${cell[0] + 1}, column ${cell[1] + 1}, ${content}, in ${equations.join(" and ")}`;
}

function equationText(puzzle: NumberCrossPuzzle, board: Board, { numbers, operator }: Equation): string {
  const [a, b, c] = numbers.map((cell) => (isFilled(puzzle, board, cell) ? String(numberAt(puzzle, cell)) : "?"));
  return `${a} ${SYMBOLS[operator]} ${b} = ${c}`;
}
