import { describe, expect, it } from "vitest";

import { summarizeOutcome as wordsmith } from "./anagram/summary";
import type { GameSlug } from "./catalog";
import { summarizeOutcome as numberCross } from "./number-cross/summary";
import { gameRules, type OutcomeOf } from "./rules";
import { summarizeOutcome as sudoku } from "./sudoku/summary";
import { summarizeOutcome as sumStrike } from "./sum-strike/summary";
import { summarizeOutcome as target } from "./target/summary";
import { summarizeOutcome as guesswork } from "./word-guess/summary";

/** Every game's summary: a game missing from here doesn't type-check. */
const summaries: { [G in GameSlug]: (outcome: OutcomeOf<G>) => string } = {
  "word-guess": guesswork,
  anagram: wordsmith,
  target,
  "sum-strike": sumStrike,
  sudoku,
  "number-cross": numberCross,
};

/**
 * Finished plays as each game stores them, and how friends see them. A summary is only asked for a finished play, so
 * every case is parsed with the game's own `parseOutcome` and must be finished by its rules first. Every game has at
 * least one, or this doesn't type-check.
 */
type SummaryCase = [stored: unknown, summary: string];

const cases: Record<GameSlug, readonly [SummaryCase, ...SummaryCase[]]> = {
  "word-guess": [
    [{ solved: true, guesses: 4 }, "Solved in 4"],
    [{ solved: true, guesses: 1 }, "Solved in 1"],
    [{ solved: false, guesses: 6 }, "Missed"],
  ],
  anagram: [
    [
      { words: 23, score: 61, milestone: "wordy", pangramsFound: 1, goalWordsFound: 7, bonusWordsFound: 2 },
      "Done · Wordy · 23 words",
    ],
    [
      { words: 7, score: 20, milestone: "getting-going", pangramsFound: 0, goalWordsFound: 7, bonusWordsFound: 0 },
      "Done · Getting going · 7 words",
    ],
  ],
  target: [
    [{ solved: true, numbersUsed: 4, par: 4 }, "Solved · 4 numbers, on par"],
    [{ solved: true, numbersUsed: 5, par: 3 }, "Solved · 5 numbers, 2 over par"],
  ],
  "sum-strike": [
    [{ solved: true, mistakes: 1, restarts: 0 }, "Solved · 2 lives left"],
    [{ solved: true, mistakes: 2, restarts: 1 }, "Solved · 1 life left · 1 restart"],
    [{ solved: true, mistakes: 0, restarts: 4 }, "Solved · 3 lives left · 4 restarts"],
  ],
  sudoku: [[{ solved: true, difficulty: "expert" }, "Solved"]],
  "number-cross": [
    [{ solved: true, mistakes: 0, restarts: 0, size: "small" }, "Solved · 3 lives left"],
    [{ solved: true, mistakes: 0, restarts: 2, size: "large" }, "Solved · 3 lives left · 2 restarts"],
  ],
};

describe.each(Object.keys(gameRules) as GameSlug[])("%s's summary of a finished play", (game) => {
  it.each(cases[game])("of %j is %j", (stored, summary) => {
    const rules = gameRules[game];
    const outcome = rules.parseOutcome(stored);

    expect(outcome).toBeDefined();
    expect(rules.isFinished(outcome as never)).toBe(true);
    expect(summaries[game](outcome as never)).toBe(summary);
  });
});
