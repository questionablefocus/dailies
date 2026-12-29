import type { LetterFeedback } from "../../../games/word-guess/evaluation";
import { MAX_GUESSES, WORD_LENGTH } from "../../../games/word-guess/puzzle";
import { Tile, TILE_POSITIONS } from "./Board";
import { FEEDBACK_COLOURS, FEEDBACK_LABELS, TYPED_TILE } from "./tileStyles";

interface Example {
  word: string;
  /** The one letter whose feedback the example shows. */
  position: number;
  feedback: LetterFeedback;
  explanation: string;
}

const EXAMPLES: readonly Example[] = [
  { word: "chair", position: 0, feedback: "correct", explanation: "C is in the word, in the right place (green)." },
  { word: "plant", position: 1, feedback: "present", explanation: "L is in the word, in a different place (yellow)." },
  { word: "mouse", position: 2, feedback: "absent", explanation: "U is not in the word (grey)." },
];

/** Guesswork's rules in brief, with example rows drawn with the board's own tiles and colours. */
export function GuessworkHowToPlay() {
  return (
    <>
      <p>
        Guess the hidden {WORD_LENGTH}-letter word in {MAX_GUESSES} tries. Each guess must be a real word. After each
        guess, the tiles show how close you are.
      </p>
      <ul className="mt-4 space-y-4">
        {EXAMPLES.map((example) => (
          <li key={example.word}>
            <ExampleRow example={example} />
            <p className="mt-1 text-sm">{example.explanation}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4">There's a new puzzle every day.</p>
    </>
  );
}

function ExampleRow({ example: { word, position, feedback } }: { example: Example }) {
  return (
    <div className="grid w-56 grid-cols-5 gap-1">
      {TILE_POSITIONS.map((tilePosition) => {
        const letter = word[tilePosition] ?? "";
        const isMarked = tilePosition === position;
        return (
          <Tile
            key={tilePosition}
            letter={letter}
            label={isMarked ? `${letter.toUpperCase()}, ${FEEDBACK_LABELS[feedback]}` : letter.toUpperCase()}
            className={isMarked ? FEEDBACK_COLOURS[feedback] : TYPED_TILE}
          />
        );
      })}
    </div>
  );
}
