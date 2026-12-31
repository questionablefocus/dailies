export type LetterFeedback = "correct" | "present" | "absent";

/**
 * Marks each letter of the guess. A letter is `present` only as many times as it appears in the
 * answer outside the positions the guess already has `correct`.
 */
export function evaluateGuess(answer: string, guess: string): LetterFeedback[] {
  const answerLetters = [...answer];
  const guessLetters = [...guess];
  const unmatchedAnswerLetters = countUnmatchedAnswerLetters(answerLetters, guessLetters);

  return guessLetters.map((letter, index) => {
    if (letter === answerLetters[index]) return "correct";

    const remaining = unmatchedAnswerLetters.get(letter) ?? 0;
    if (remaining === 0) return "absent";

    unmatchedAnswerLetters.set(letter, remaining - 1);
    return "present";
  });
}

function countUnmatchedAnswerLetters(
  answerLetters: readonly string[],
  guessLetters: readonly string[],
): Map<string, number> {
  const counts = new Map<string, number>();
  answerLetters.forEach((letter, index) => {
    if (guessLetters[index] !== letter) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  });
  return counts;
}

const FEEDBACK_STRENGTH: Record<LetterFeedback, number> = { absent: 0, present: 1, correct: 2 };

/** The best feedback each guessed letter has received so far, for colouring an on-screen keyboard. */
export function keyboardState(answer: string, guesses: readonly string[]): ReadonlyMap<string, LetterFeedback> {
  const bestFeedbackByLetter = new Map<string, LetterFeedback>();

  for (const guess of guesses) {
    const guessLetters = [...guess];
    evaluateGuess(answer, guess).forEach((feedback, index) => {
      const letter = guessLetters[index];
      if (letter === undefined) return;
      const known = bestFeedbackByLetter.get(letter);
      if (!known || FEEDBACK_STRENGTH[feedback] > FEEDBACK_STRENGTH[known]) {
        bestFeedbackByLetter.set(letter, feedback);
      }
    });
  }

  return bestFeedbackByLetter;
}
