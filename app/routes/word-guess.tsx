import { GuessworkGame } from "~/games/word-guess/GuessworkGame";

import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import type { Route } from "./+types/word-guess";

// A fixed practice puzzle until daily puzzles and saved progress are wired up.
const PRACTICE_PUZZLE: WordGuessPuzzle = { answer: "plank" };
const PRACTICE_PUZZLE_NUMBER = 0;
const isAnyFiveLetters = (word: string) => /^[a-z]{5}$/.test(word);

export function meta(): Route.MetaDescriptors {
  return [{ title: "Guesswork: practice | Dailies" }];
}

export default function GuessworkPage() {
  return (
    <>
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Guesswork</h1>
        <span className="rounded-full bg-orange-100 px-3 py-0.5 text-sm font-medium text-orange-800">Practice</span>
      </div>
      <GuessworkGame puzzle={PRACTICE_PUZZLE} puzzleNumber={PRACTICE_PUZZLE_NUMBER} isValidGuess={isAnyFiveLetters} />
    </>
  );
}
