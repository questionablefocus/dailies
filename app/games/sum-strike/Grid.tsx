import { type CSSProperties, type Ref, useImperativeHandle, useState } from "react";

import { GameButton } from "~/components/GameButton";
import { type GridHandle, type RovingCellProps, useRovingGrid } from "~/components/roving-grid";

import { type Board, cellState, type CellState, type LineSum } from "../../../games/sum-strike/board";
import { type ByLine, type Cell, GRID_SIZE, type SumStrikePuzzle } from "../../../games/sum-strike/puzzle";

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
    <table ref={container} aria-label="Grid" className="mx-auto border-separate" style={CELL_SIZE_VARIABLES}>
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

/** The gap between squares, across and down. */
const GAP = "2px";
/** How wide the row targets' column is, as a share of a cell. */
const ROW_TARGET_SHARE = 0.75;
/** The narrowest the row targets' column gets: 22 px, what a two-digit target needs at its smallest. */
const ROW_TARGET_FLOOR = "1.375rem";
/** Border spacing puts a gap before each column (the row targets, then the cells) and one after the last. */
const GAPS_ACROSS = GRID_SIZE + 2;

/**
 * Every cell is the same square, `--cell` wide (see "Sizing grid games" in PLAN §1.4): as wide as the game's column
 * (`cqw`, from the lives-game page) leaves for seven cells once the gaps and the row targets are taken off, up to 56 px.
 * A row target is `--target` wide, three quarters of a cell but never under its floor; the two terms in `--cell`'s
 * `min()` are the cell with the target at its share and at its floor, and the smaller one is always the one that fits.
 */
const CELL_SIZE_VARIABLES = {
  "--gap": GAP,
  "--cell": `min(3.5rem, calc((100cqw - ${GAPS_ACROSS} * var(--gap)) / ${GRID_SIZE + ROW_TARGET_SHARE}), calc((100cqw - ${GAPS_ACROSS} * var(--gap) - ${ROW_TARGET_FLOOR}) / ${GRID_SIZE}))`,
  "--target": `max(calc(var(--cell) * ${ROW_TARGET_SHARE}), ${ROW_TARGET_FLOOR})`,
  "--digit-text": "min(calc(var(--cell) * 0.8), max(calc(var(--cell) * 0.65), 1.25rem))",
  "--target-text": "min(calc(min(var(--cell), var(--target)) * 0.65), max(calc(var(--cell) * 0.5), 0.875rem))",
  "--tick": "max(calc(var(--cell) * 0.3), 0.625rem)",
  "--tick-gap": "2px",
  borderSpacing: "var(--gap)",
} as CSSProperties;

/**
 * A digit (`--digit-text`) is 65% of its cell, and at least 20 px (1.25 rem, so it grows with zoom and a larger default font) up to 0.8
 * of the cell, where its glyph's box still fits: 23 px on a 320 px phone, 27 px at 375 px and 36 px on a desktop, and
 * 20 px on a 375 px phone zoomed to 150%. A target is half a cell and at least 14 px (`--target-text`), up to 0.65 of
 * the narrower of a cell and the row targets, so two digits fit both its column and the row targets' column.
 */
const DIGIT_TEXT = "text-(length:--digit-text) leading-none";
const TARGET_TEXT = "text-(length:--target-text) leading-none";

/** How a cell is read out to screen readers. */
const CELL_STATE_LABELS: Record<CellState, string> = {
  open: "",
  struck: "struck out",
  circled: "circled",
  kept: "circled for you",
};

/**
 * A struck cell keeps its digit readable: muted and flat instead of a raised tile, with a slash behind the digit (at
 * least 3:1 against the fill) whose halo in the fill's colour stops it at the digit's strokes. So struck, open and
 * circled cells differ by shape and not only by colour. Forced colours (Windows High Contrast) drop backgrounds and
 * shadows, so there a struck digit is lined through and a circle is an outline. A circle a mistake leaves looks like
 * the player's own: the lost life and the message say what happened.
 */
const STRUCK_FILL = "[--struck-fill:var(--color-stone-100)] bg-(--struck-fill)";
const STRUCK_SLASH =
  "bg-[linear-gradient(to_bottom_right,transparent_calc(50%_-_1px),var(--color-stone-500)_calc(50%_-_1px),var(--color-stone-500)_calc(50%_+_1px),transparent_calc(50%_+_1px))]";
const STRUCK_DIGIT_HALO =
  "[text-shadow:0_0_2px_var(--struck-fill),0_0_2px_var(--struck-fill),0_0_3px_var(--struck-fill),0_0_3px_var(--struck-fill)]";
const CIRCLED =
  "rounded-full bg-white font-bold text-violet-800 ring-2 ring-violet-600 forced-colors:outline-2 forced-colors:outline-solid";
const CELL_STYLES: Record<CellState, string> = {
  open: "rounded-md bg-white font-bold text-stone-900 shadow-sm ring-1 ring-stone-200",
  struck: `rounded-md ${STRUCK_FILL} font-semibold text-stone-600 ${STRUCK_SLASH} ${STRUCK_DIGIT_HALO} forced-colors:line-through`,
  circled: CIRCLED,
  kept: CIRCLED,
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
      className={`block size-(--cell) ${DIGIT_TEXT} tabular-nums ${CELL_STYLES[state]}`}
    >
      {digit}
    </GameButton>
  );
}

/**
 * Row targets sit beside their row, right-aligned, with their line ending where the row's digits' lines end, so they
 * read on the same line; the room above the number, less a small gap, is left for the tick. Column targets sit on top
 * of their column, as tall as the number (and the room its glyphs need below it), the gap and a tick above it.
 */
const TARGET_PLACES: Record<"row" | "col", string> = {
  row: "w-(--target) text-right align-bottom pb-[calc((var(--cell)_-_var(--digit-text))/2)] [--tick-room:calc((var(--cell)_+_var(--digit-text))/2_-_var(--target-text)_-_var(--tick-gap))]",
  col: "h-[calc(var(--target-text)*1.15_+_var(--tick-gap)_+_var(--tick))] pb-[0.15em] text-center align-bottom [--tick-room:var(--tick)]",
};

/**
 * The tick (`--tick`) is 30% of a cell and at least 10 px (0.625 rem), but never bigger than the room above the
 * target's number, so it never touches the number: a zoomed-in phone shrinks a row's tick before its number. It's
 * drawn, not a text glyph, so no fallback font makes it taller than its room.
 */
const TICK_SIZE = "size-[min(var(--tick-room),var(--tick))]";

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
      className={`relative ${TARGET_PLACES[scope]} ${TARGET_TEXT} font-bold tabular-nums ${
        line.complete ? "text-emerald-700" : "text-stone-700"
      }`}
    >
      {line.target}
      {line.complete && (
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`absolute top-0 right-0 ${TICK_SIZE}`}
        >
          <path d="M2 6.5l2.5 2.5L10 3" />
        </svg>
      )}
    </th>
  );
}

function cellLabel(digit: number, [row, column]: Cell, state: CellState): string {
  const position = `row ${row + 1}, column ${column + 1}`;
  return [String(digit), position, CELL_STATE_LABELS[state]].filter(Boolean).join(", ");
}
