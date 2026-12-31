import { restart, strike, STRUCK_CELLS, threeMistakes } from "../games/sum-strike/test-puzzles";
import {
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  fixtureTargetPuzzleOn,
  type ProgressOn,
  solvingNumberCrossMovesOn,
  solvingSudokuMovesOn,
  wrongNumberCrossMoveOn,
} from "./support";

/** Shared per-game sample plays for Worker tests, keyed by puzzle date so daily fixtures stay distinct. */

export const guessworkPlays = {
  solvedInOne: (date: string) => ({ guesses: [fixtureAnswerOn(date)] }),
  solvedInTwo: (date: string) => ({ guesses: ["slate", fixtureAnswerOn(date)] }),
  solvedInFour: (date: string) => ({ guesses: ["slate", "pious", "house", fixtureAnswerOn(date)] }),
  lost: (_date: string) => ({ guesses: ["slate", "pious", "house", "plant", "mouse", "light"] }),
  threeGuesses: (_date: string) => ({ guesses: ["slate", "pious", "house"] }),
  oneGuess: (_date: string) => ({ guesses: ["slate"] }),
} satisfies Record<string, ProgressOn>;

/** Fixture Wordsmith puzzles: max score 39, so "Getting going" is 2 points, "Wordy" 12, and goal words reach "Lexicon" (37). */
export const wordsmithPlays = {
  goalWordsOnly: (date: string) => ({ foundWords: fixtureGoalWordsOn(date) }),
  pangramOnly: (date: string) => ({ foundWords: fixtureAnagramPuzzleOn(date).pangrams }),
  twoShortWords: (_date: string) => ({ foundWords: ["acre", "care"] }),
  oneShortWord: (_date: string) => ({ foundWords: ["acre"] }),
} satisfies Record<string, ProgressOn>;

/** Fixture Target puzzles share the numbers 100 8 7 5 3 2 (par 3); today's target is 803. */
export const targetPlays = {
  startedNotSolved: (_date: string) => ({ started: true, steps: [] }),
  solvedOnPar: (date: string) => ({ started: true, steps: fixtureTargetPuzzleOn(date).solution }),
  /** Today only: makes 803 as 100 × 8 + (5 − 2), with 4 numbers. */
  solvedOverParToday: (_date: string) => ({
    started: true,
    steps: [
      { left: 0, operator: "*", right: 1 },
      { left: 3, operator: "-", right: 5 },
      { left: 6, operator: "+", right: 7 },
    ],
  }),
} satisfies Record<string, ProgressOn>;

/** Fixture Sum Strike puzzles strike out `strikePuzzle`'s cells every day, whatever their digits. */
export const sumStrikePlays = {
  solvedMistakeFree: (_date: string) => ({ moves: STRUCK_CELLS.map(strike) }),
  mistakeThenSolved: (_date: string) => ({ moves: [threeMistakes[0]!, ...STRUCK_CELLS.map(strike)] }),
  restartedThenSolved: (_date: string) => ({
    moves: [...threeMistakes, restart, ...STRUCK_CELLS.map(strike)],
  }),
  oneStrike: (_date: string) => ({ moves: [strike(STRUCK_CELLS[0]!)] }),
  oneMistake: (_date: string) => ({ moves: [threeMistakes[0]!] }),
} satisfies Record<string, ProgressOn>;

/** Fixture Sudoku puzzles fill the same empty cells every day with the day's digits. */
export const sudokuPlays = {
  solved: (date: string) => ({ moves: solvingSudokuMovesOn(date) }),
  oneMove: (date: string) => ({ moves: solvingSudokuMovesOn(date).slice(0, 1) }),
} satisfies Record<string, ProgressOn>;

export const numberCrossPlays = {
  solved: (date: string) => ({ moves: solvingNumberCrossMovesOn(date) }),
  mistakeThenSolved: (date: string) => ({
    moves: [wrongNumberCrossMoveOn(date), ...solvingNumberCrossMovesOn(date)],
  }),
  oneMove: (date: string) => ({ moves: solvingNumberCrossMovesOn(date).slice(0, 1) }),
  oneMistake: (date: string) => ({ moves: [wrongNumberCrossMoveOn(date)] }),
} satisfies Record<string, ProgressOn>;
