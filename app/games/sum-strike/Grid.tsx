import { type CSSProperties, type Ref, useImperativeHandle, useState } from "react";

import { GameButton } from "~/components/GameButton";
import { type GridHandle, type RovingCellProps, useRovingGrid } from "~/components/roving-grid";

import { type Board, cellState, type CellState, type LineSum } from "../../../games/sum-strike/board";
import { type ByLine, type Cell, GRID_SIZE, type SumStrikePuzzle } from "../../../games/sum-strike/puzzle";

/**
 * The 7×7 grid with each row's target on its left and each column's above it, green once a line meets its target.
 * The grid is one tab stop: arrow keys move between its cells, and Tab moves on past it.
 */
export function Grid({
  ref,
  puzzle,
  board,
  lineSums,
  locked,
  solved,
  onTap,
}: {
  ref?: Ref<GridHandle>;
  puzzle: SumStrikePuzzle;
  board: Board;
  lineSums: ByLine<LineSum>;
  /** True once the grid takes no more taps: solved, or out of lives. */
  locked: boolean;
  /** True once every row and column meets its target: the grid settles into its calm, finished look. */
  solved: boolean;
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
                  solved={solved}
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
 * A struck cell recedes behind open and circled ones but keeps its digit recognisable: a flat, muted cell instead of a
 * raised tile, the digit a mid grey (at least 3:1 against the cell, which counts as large text at these bold sizes)
 * and a light slash behind it, whose halo in the cell's colour stops it at the digit's strokes. The slash can be
 * lighter than the digit, since the cell's name says it's struck. So struck, open and circled cells differ by shape
 * and not only by colour. Forced colours (Windows High Contrast) drop backgrounds and shadows, so there a struck
 * digit is lined through and a circle is an outline. A circle a mistake leaves looks like the player's own: the lost
 * life and the message say what happened.
 */
const STRUCK_DIGIT = "font-bold text-[color-mix(in_oklab,var(--color-stone-400),var(--color-stone-500))]";
const STRUCK_SLASH =
  "bg-[linear-gradient(to_bottom_right,transparent_calc(50%_-_1px),var(--color-stone-300)_calc(50%_-_1px),var(--color-stone-300)_calc(50%_+_1px),transparent_calc(50%_+_1px))]";
const STRUCK_DIGIT_HALO =
  "[text-shadow:0_0_2px_var(--struck-fill),0_0_2px_var(--struck-fill),0_0_3px_var(--struck-fill),0_0_3px_var(--struck-fill)]";
const STRUCK = `rounded-md [--struck-fill:var(--color-stone-100)] bg-(--struck-fill) ${STRUCK_SLASH} ${STRUCK_DIGIT_HALO} ${STRUCK_DIGIT} forced-colors:line-through`;
const OPEN = "rounded-md bg-white font-bold text-stone-900 ring-1 ring-stone-200";
const CIRCLED =
  "rounded-full bg-white font-bold text-violet-800 ring-2 ring-violet-600 forced-colors:outline-2 forced-colors:outline-solid";
const CELL_STYLES: Record<CellState, string> = {
  open: `${OPEN} shadow-sm`,
  struck: STRUCK,
  circled: CIRCLED,
  kept: CIRCLED,
};

/**
 * Once solved, the grid settles: the numbers that stay in stand plain on flat tiles, the circles (notes that have done
 * their job) gone, and struck cells lose their fill and slash, leaving only their muted digit on the page. Their
 * names still say struck and circled.
 */
const SOLVED_CELL_STYLES: Record<CellState, string> = {
  open: OPEN,
  struck: `${STRUCK_DIGIT} forced-colors:line-through`,
  circled: OPEN,
  kept: OPEN,
};

function CellButton({
  digit,
  cell,
  state,
  rovingProps,
  locked,
  solved,
  onTap,
}: {
  digit: number;
  cell: Cell;
  state: CellState;
  /** The grid's tab stop and arrow keys, from `useRovingGrid`. */
  rovingProps: RovingCellProps;
  locked: boolean;
  solved: boolean;
  onTap: (cell: Cell) => void;
}) {
  const look = (solved ? SOLVED_CELL_STYLES : CELL_STYLES)[state];
  return (
    <GameButton
      {...rovingProps}
      aria-label={cellLabel(digit, cell, state)}
      disabled={locked}
      onClick={() => onTap(cell)}
      className={`block size-(--cell) ${DIGIT_TEXT} tabular-nums ${look}`}
    >
      {digit}
    </GameButton>
  );
}

/**
 * Row targets sit beside their row, right-aligned, with their line ending where the row's digits' lines end, so they
 * read on the same line. Column targets sit on top of their column, with room above and below the number for its glyphs.
 */
const TARGET_PLACES: Record<"row" | "col", string> = {
  row: "w-(--target) text-right align-bottom pb-[calc((var(--cell)_-_var(--digit-text))/2)]",
  col: "py-[0.15em] text-center align-bottom",
};

/**
 * A target turns green once its line adds up. Green alone isn't enough for every player, so a met target also drops
 * from bold to regular, and an unmet one is near-black: the two differ in lightness by over 3:1 as well as in hue and
 * weight. Both stay the same width, so meeting a target never moves the grid under the player's finger.
 */
const TARGET_LOOKS = {
  unmet: "font-bold text-stone-900",
  met: "font-normal text-emerald-700",
};

/** A row's or column's target, heading its line. */
function LineTarget({ scope, label, line }: { scope: "row" | "col"; label: string; line: LineSum }) {
  const status = line.complete ? "complete" : `${line.sum} so far`;
  return (
    <th
      scope={scope}
      aria-label={`${label} target ${line.target}, ${status}`}
      className={`${TARGET_PLACES[scope]} ${TARGET_TEXT} tabular-nums ${TARGET_LOOKS[line.complete ? "met" : "unmet"]}`}
    >
      {line.target}
    </th>
  );
}

function cellLabel(digit: number, [row, column]: Cell, state: CellState): string {
  const position = `row ${row + 1}, column ${column + 1}`;
  return [String(digit), position, CELL_STATE_LABELS[state]].filter(Boolean).join(", ");
}
