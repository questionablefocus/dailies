const TILE_SIZE = 3.8;
const TILE_PITCH = 4.65;
const OUTLINE_WIDTH = 0.9;

/** The board, a row per guess: `#` a tile coloured by feedback, `.` an empty tile. */
const BOARD = ["#..#.", "##.##", "....."];

const tiles = BOARD.flatMap((row, rowIndex) =>
  [...row].map((tile, column) => ({
    x: 0.8 + column * TILE_PITCH,
    y: 5.45 + rowIndex * TILE_PITCH,
    filled: tile === "#",
  })),
);

/** Guesswork's icon: a short board of five-letter rows, the guesses so far coloured in. */
export function GuessworkIcon() {
  return tiles.map(({ x, y, filled }) =>
    filled ? (
      <rect
        key={`${x},${y}`}
        x={x}
        y={y}
        width={TILE_SIZE}
        height={TILE_SIZE}
        rx={0.8}
        fill="currentColor"
        stroke="none"
      />
    ) : (
      <rect
        key={`${x},${y}`}
        x={x + OUTLINE_WIDTH / 2}
        y={y + OUTLINE_WIDTH / 2}
        width={TILE_SIZE - OUTLINE_WIDTH}
        height={TILE_SIZE - OUTLINE_WIDTH}
        rx={0.6}
        strokeWidth={OUTLINE_WIDTH}
      />
    ),
  );
}
