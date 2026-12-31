import { WORD_LENGTH } from "../../../games/word-guess/puzzle";

export const TILE_POSITIONS = Array.from({ length: WORD_LENGTH }, (_, position) => position);

/** One letter on the board, with its feedback as an accessible label. */
export function Tile({
  label,
  letter,
  className,
  animationDelayMs,
}: {
  label: string;
  letter?: string;
  className: string;
  animationDelayMs?: number;
}) {
  return (
    <div
      // A tile is a letter plus its feedback. No native element names that, so it's an image with a label.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={label}
      style={animationDelayMs === undefined ? undefined : { animationDelay: `${animationDelayMs}ms` }}
      className={`flex aspect-square items-center justify-center rounded-md border-2 text-3xl font-bold uppercase select-none ${className}`}
    >
      {letter}
    </div>
  );
}
