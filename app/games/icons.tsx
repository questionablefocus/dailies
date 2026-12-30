import type { ReactNode } from "react";

import type { GameSlug } from "../../games/catalog";

const TILE_COLUMNS = [1.25, 7.25, 13.25, 19.25];
const TILE_ROWS = [4.25, 10.25, 16.25];

/** Guesswork: a board of letter tiles, the first guess filled in and the second under way. */
function GuessworkIcon() {
  const filledTilesInRow = [4, 2, 0];
  return TILE_ROWS.map((y, row) =>
    TILE_COLUMNS.map((x, column) => (
      <rect
        key={`${x},${y}`}
        x={x}
        y={y}
        width={3.5}
        height={3.5}
        rx={0.75}
        fill={column < filledTilesInRow[row]! ? "currentColor" : "none"}
        strokeWidth={1.25}
      />
    )),
  );
}

/** Wordsmith: a letter tile with an A on it, in front of another tile. */
function WordsmithIcon() {
  return (
    <>
      <path d="M8 3.5h10.5a2 2 0 0 1 2 2V16" />
      <rect x={3.5} y={7} width={13.5} height={13.5} rx={2} />
      <path d="M7 17.5l3.25-7.5 3.25 7.5M8.2 15h4.1" />
    </>
  );
}

/** Target: a bullseye. */
function TargetIcon() {
  return (
    <>
      <circle cx={12} cy={12} r={9} />
      <circle cx={12} cy={12} r={5.5} />
      <circle cx={12} cy={12} r={2} fill="currentColor" />
    </>
  );
}

const CELL_POSITIONS = [2.5, 9.5, 16.5];

/** Strikeout: a grid of cells, one struck out and one circled. */
function StrikeoutIcon() {
  return CELL_POSITIONS.map((y, row) =>
    CELL_POSITIONS.map((x, column) => {
      const key = `${x},${y}`;
      if (row === 0 && column === 2) return <circle key={key} cx={x + 2.5} cy={y + 2.5} r={2.75} />;
      if (row === 1 && column === 1) {
        return (
          <g key={key}>
            <rect x={x} y={y} width={5} height={5} rx={1} strokeOpacity={0.5} />
            <path d={`M${x - 1} ${y + 6}L${x + 6} ${y - 1}`} strokeWidth={2} />
          </g>
        );
      }
      return <rect key={key} x={x} y={y} width={5} height={5} rx={1} />;
    }),
  );
}

/** Sudoku: a grid split into 3×3 boxes, with a few digits given. */
function SudokuIcon() {
  return (
    <>
      <rect x={3} y={3} width={18} height={18} rx={1.5} strokeWidth={2} />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
      {[
        [6, 6],
        [18, 6],
        [12, 12],
        [6, 18],
      ].map(([cx, cy]) => (
        <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={1.1} fill="currentColor" stroke="none" />
      ))}
    </>
  );
}

const iconDrawings: { [G in GameSlug]: () => ReactNode } = {
  "word-guess": GuessworkIcon,
  anagram: WordsmithIcon,
  target: TargetIcon,
  "sum-strike": StrikeoutIcon,
  sudoku: SudokuIcon,
};

/**
 * A game's icon, a 24×24 drawing in the text colour for showing beside its name. Hidden from screen readers, since the
 * name is always next to it.
 */
export function GameIcon({ game, className = "size-6 shrink-0" }: { game: GameSlug; className?: string }) {
  const Drawing = iconDrawings[game];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-game-icon={game}
      className={className}
    >
      <Drawing />
    </svg>
  );
}
