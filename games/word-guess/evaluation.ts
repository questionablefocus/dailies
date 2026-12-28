export type LetterFeedback = "correct" | "present" | "absent";

/**
 * Marks each letter of the guess. A letter is `present` only as many times as it appears in the
 * answer outside the positions the guess already has `correct`.
 */
export function evaluateGuess(answer: string, guess: string): LetterFeedback[] {
  const unmatchedAnswerLetters = countUnmatchedAnswerLetters(answer, guess);

  return [...guess].map((letter, index) => {
    if (letter === answer[index]) return "correct";

    const remaining = unmatchedAnswerLetters.get(letter) ?? 0;
    if (remaining === 0) return "absent";

    unmatchedAnswerLetters.set(letter, remaining - 1);
    return "present";
  });
}

function countUnmatchedAnswerLetters(answer: string, guess: string): Map<string, number> {
  const counts = new Map<string, number>();
  [...answer].forEach((letter, index) => {
    if (guess[index] !== letter) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  });
  return counts;
}

const FEEDBACK_STRENGTH: Record<LetterFeedback, number> = { absent: 0, present: 1, correct: 2 };

/** The best feedback each guessed letter has received so far, for colouring an on-screen keyboard. */
export function keyboardState(answer: string, guesses: readonly string[]): ReadonlyMap<string, LetterFeedback> {
  const bestFeedbackByLetter = new Map<string, LetterFeedback>();

  for (const guess of guesses) {
    evaluateGuess(answer, guess).forEach((feedback, index) => {
      const letter = guess[index] as string;
      const known = bestFeedbackByLetter.get(letter);
      if (!known || FEEDBACK_STRENGTH[feedback] > FEEDBACK_STRENGTH[known]) {
        bestFeedbackByLetter.set(letter, feedback);
      }
    });
  }

  return bestFeedbackByLetter;
}
