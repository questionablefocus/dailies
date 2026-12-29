import { evaluateGuess, type LetterFeedback } from "../../../games/word-guess/evaluation";
import { MAX_GUESSES, WORD_LENGTH } from "../../../games/word-guess/puzzle";
import { FEEDBACK_COLOURS, FEEDBACK_LABELS, TILE_REVEAL_STAGGER_MS } from "./tileStyles";

interface BoardProps {
  answer: string;
  guesses: readonly string[];
  currentGuess: string;
  /** Row whose feedback is being revealed right now, if any. */
  revealingRowIndex: number | null;
  /** Changes on every rejected guess, so the current row shakes again each time. */
  rejectionCount: number;
}

const ROW_INDEXES = Array.from({ length: MAX_GUESSES }, (_, rowIndex) => rowIndex);
const TILE_POSITIONS = Array.from({ length: WORD_LENGTH }, (_, position) => position);

export function Board({ answer, guesses, currentGuess, revealingRowIndex, rejectionCount }: BoardProps) {
  const isStillGuessing = guesses.length < MAX_GUESSES && !guesses.includes(answer);

  function renderRow(rowIndex: number) {
    const rowNumber = rowIndex + 1;
    const guess = guesses[rowIndex];
    if (guess !== undefined) {
      return (
        <GuessedRow
          key={rowIndex}
          rowNumber={rowNumber}
          guess={guess}
          feedback={evaluateGuess(answer, guess)}
          isRevealing={rowIndex === revealingRowIndex}
        />
      );
    }
    const isCurrentRow = isStillGuessing && rowIndex === guesses.length;
    return (
      <UnsubmittedRow
        key={rowIndex}
        rowNumber={rowNumber}
        letters={isCurrentRow ? currentGuess : ""}
        className={isCurrentRow ? shakeAnimationFor(rejectionCount) : ""}
      />
    );
  }

  return (
    <fieldset aria-label="Guesses" className="mx-auto grid w-full max-w-[21rem] min-w-0 gap-1.5">
      {ROW_INDEXES.map(renderRow)}
    </fieldset>
  );
}

function GuessedRow({
  rowNumber,
  guess,
  feedback,
  isRevealing,
}: {
  rowNumber: number;
  guess: string;
  feedback: LetterFeedback[];
  isRevealing: boolean;
}) {
  return (
    <TileRow rowNumber={rowNumber}>
      {TILE_POSITIONS.map((position) => {
        const letter = guess[position] ?? "";
        const letterFeedback = feedback[position] as LetterFeedback;
        return (
          <Tile
            key={position}
            label={`${letter.toUpperCase()}, ${FEEDBACK_LABELS[letterFeedback]}`}
            letter={letter}
            className={`${FEEDBACK_COLOURS[letterFeedback]} ${isRevealing ? "motion-safe:animate-tile-reveal" : ""}`}
            animationDelayMs={isRevealing ? position * TILE_REVEAL_STAGGER_MS : undefined}
          />
        );
      })}
    </TileRow>
  );
}

/**
 * Alternates between two identical shake animations: changing the animation name restarts it, so the row
 * shakes on every rejection without remounting its tiles.
 */
function shakeAnimationFor(rejectionCount: number): string {
  if (rejectionCount === 0) return "";
  return rejectionCount % 2 === 1 ? "motion-safe:animate-row-shake" : "motion-safe:animate-row-shake-again";
}

function UnsubmittedRow({ rowNumber, letters, className }: { rowNumber: number; letters: string; className?: string }) {
  return (
    <TileRow rowNumber={rowNumber} className={className}>
      {TILE_POSITIONS.map((position) => {
        const letter = letters[position];
        return letter ? (
          <Tile
            key={position}
            label={letter.toUpperCase()}
            letter={letter}
            className="border-slate-500 bg-white text-slate-900 motion-safe:animate-tile-pop"
          />
        ) : (
          <Tile key={position} label="empty" className="border-slate-300 bg-white" />
        );
      })}
    </TileRow>
  );
}

function TileRow({
  rowNumber,
  className = "",
  children,
}: {
  rowNumber: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset aria-label={`Guess ${rowNumber}`} className={`grid min-w-0 grid-cols-5 gap-1.5 ${className}`}>
      {children}
    </fieldset>
  );
}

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
