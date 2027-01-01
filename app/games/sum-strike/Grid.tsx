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
  /** True once the puzzle is solved (not out of lives or moves): the grid settles into its calm, finished look. */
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
    <table
      ref={container}
      aria-label="Grid"
      className={`mx-auto border-separate ${WHERE_LARGE_DIGITS_FIT}`}
      style={CELL_SIZE_VARIABLES}
    >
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
/** The largest share of its cell a digit takes, where its glyph's box still fits. */
const DIGIT_CAP = 0.8;
/**
 * WCAG's large text, for bold: 14 pt (18.67 px). A struck digit's muted grey is only 3:1, enough for large text alone.
 * Where the column can hold seven such digits, the cell grows to fit one before the row targets keep their floor (see
 * `CELL_SIZE_VARIABLES` and `WHERE_LARGE_DIGITS_FIT`).
 */
const LARGE_BOLD_TEXT = "14pt";

/**
 * Seven digits can be large text only in a column at least 199 px wide: seven and three-quarter cells of 17.5 pt (a
 * `LARGE_BOLD_TEXT` digit at `DIGIT_CAP` of its cell, with the row targets' column at its share of one) and nine 2 px
 * gaps, 198.8 px. Tailwind needs the width written out, so keep it in step with `GRID_SIZE`, `ROW_TARGET_SHARE`,
 * `DIGIT_CAP`, `LARGE_BOLD_TEXT` and `GAP`. In a narrower column (a phone zoomed past about 190%), the cell doesn't
 * grow for large digits (`--large-digits-fit` turns that floor off), so the row targets keep their floor, and a struck
 * digit (`--struck-digit`), no longer large text, goes back to stone-600 (7:1); elsewhere it's a mid grey at 3:1.
 */
const WHERE_LARGE_DIGITS_FIT =
  "[--struck-digit:color-mix(in_oklab,var(--color-stone-400),var(--color-stone-500))] @max-[199px]:[--struck-digit:var(--color-stone-600)] @max-[199px]:[--large-digits-fit:0]";

/**
 * Every cell is the same square, `--cell` wide (see "Sizing grid games" in PLAN §1.4): as wide as the game's column
 * (`cqw`, from the lives-game page) leaves for seven cells once the gaps (`--room`) and the row targets are taken off,
 * up to 56 px. A row target is `--target` wide, three quarters of a cell but never under its floor, unless keeping the
 * floor would shrink a digit below large text where the column could hold large digits: a larger default font grows
 * the floor (it's in rem), and without this would push the digits below large text. So `--cell` is the smallest of the
 * cap, the cell with the target at its share, and the cell with the target at its floor but, where large digits fit,
 * no smaller than one whose digit is large text (`--large-digit-cell`); `--target` takes what's left, up to its share
 * or floor.
 */
const CELL_SIZE_VARIABLES = {
  "--gap": GAP,
  "--room": `calc(100cqw - ${GAPS_ACROSS} * var(--gap))`,
  "--large-digit-cell": `calc(${LARGE_BOLD_TEXT} / ${DIGIT_CAP} * var(--large-digits-fit, 1))`,
  "--cell": `min(3.5rem, calc(var(--room) / ${GRID_SIZE + ROW_TARGET_SHARE}), max(calc((var(--room) - ${ROW_TARGET_FLOOR}) / ${GRID_SIZE}), var(--large-digit-cell)))`,
  "--target": `min(max(calc(var(--cell) * ${ROW_TARGET_SHARE}), ${ROW_TARGET_FLOOR}), calc(var(--room) - ${GRID_SIZE} * var(--cell)))`,
  "--digit-text": `min(calc(var(--cell) * ${DIGIT_CAP}), max(calc(var(--cell) * 0.65), 1.25rem, ${LARGE_BOLD_TEXT}))`,
  "--target-text": "min(calc(min(var(--cell), var(--target)) * 0.65), max(calc(var(--cell) * 0.5), 0.875rem))",
  borderSpacing: "var(--gap)",
} as CSSProperties;

/**
 * A digit (`--digit-text`) is 65% of its cell, and at least 20 px (1.25 rem, so it grows with zoom and a larger default
 * font, and never under large text, `LARGE_BOLD_TEXT`) up to `DIGIT_CAP` of the cell: 23 px on a 320 px phone, 27 px
 * at 375 px and 36 px on a desktop, 20 px on a 375 px phone zoomed to 150%, and large text wherever the column holds
 * seven large digits (`WHERE_LARGE_DIGITS_FIT`). A
 * target is half a cell and at least 14 px (`--target-text`), up to 0.65 of the narrower of a cell and the row
 * targets, so two digits fit both its column and the row targets' column.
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
 * raised tile, the digit a bold mid grey and a light slash behind it, whose halo in the cell's colour stops it at the
 * digit's strokes. The slash can be lighter than the digit, since the cell's name says it's struck. So struck, open
 * and circled cells differ by shape and not only by colour. Forced colours (Windows High Contrast) drop backgrounds
 * and shadows, so there a struck digit is lined through and a circle is an outline. A circle a mistake leaves looks
 * like the player's own: the lost life and the message say what happened.
 *
 * The digit's grey, `--struck-digit`, is 3:1 against the cell where the digit is large text, and 7:1 where it can't
 * be (`WHERE_LARGE_DIGITS_FIT`).
 */
const STRUCK_DIGIT = "font-bold text-(--struck-digit) forced-colors:line-through";
const STRUCK_SLASH =
  "bg-[linear-gradient(to_bottom_right,transparent_calc(50%_-_1px),var(--color-stone-300)_calc(50%_-_1px),var(--color-stone-300)_calc(50%_+_1px),transparent_calc(50%_+_1px))]";
const STRUCK_DIGIT_HALO =
  "[text-shadow:0_0_2px_var(--struck-fill),0_0_2px_var(--struck-fill),0_0_3px_var(--struck-fill),0_0_3px_var(--struck-fill)]";
const STRUCK = `rounded-md [--struck-fill:var(--color-stone-100)] bg-(--struck-fill) ${STRUCK_SLASH} ${STRUCK_DIGIT_HALO} ${STRUCK_DIGIT}`;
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
 * Once solved, the grid settles: struck cells lose their fill and slash, leaving only their muted digit on the page,
 * and every number that stays stands plain on a flat tile, the circles (notes that have done their job) gone. Their
 * names still say struck and circled.
 */
function solvedLook(state: CellState): string {
  return state === "struck" ? STRUCK_DIGIT : OPEN;
}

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
  const look = solved ? solvedLook(state) : CELL_STYLES[state];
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
  col: "pt-[0.2em] pb-[0.15em] text-center align-bottom",
};

/**
 * A target turns green once its line adds up. Green alone isn't enough for every player, so a met target also drops
 * from bold to regular, and an unmet one is near-black: the two differ in lightness by over 3:1 as well as in hue and
 * weight. Forced colours (Windows High Contrast) turn both the same colour, so there a met target is also underlined.
 * Both stay the same width, so meeting a target never moves the grid under the player's finger.
 */
const TARGET_LOOKS: Record<"met" | "unmet", string> = {
  unmet: "font-bold text-stone-900",
  met: "font-normal text-emerald-700 forced-colors:underline forced-colors:decoration-2 forced-colors:underline-offset-2",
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
