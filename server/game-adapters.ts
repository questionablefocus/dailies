import type { GameSlug } from "../games/catalog";
import type { GameRules } from "../games/game-rules";
import { gameRules, type MoveDepsOf } from "../games/rules";
import { isValidWordGuess } from "./word-lists";

export interface ProgressState {
  progress: unknown;
  finished: boolean;
  outcome: unknown;
  countsTowardStreak: boolean;
}

export type ProgressCheck = { accepted: true; state: ProgressState } | { accepted: false; reason: ProgressRejection };

export type ProgressRejection = "invalid_progress" | "no_moves" | "progress_rewound";

/** What the Puzzle Catalog and Plays need from a game, whichever game it is. */
export interface GameAdapter {
  /**
   * The definition, if it has the shape this game's puzzles need, with its repeat key: what may never repeat across
   * the game's puzzles.
   */
  parseDefinition(definition: unknown): { definition: unknown; repeatKey: string } | undefined;
  /** Checks a progress snapshot for a puzzle, given the progress saved so far (if any). */
  checkProgress(definition: unknown, snapshot: unknown, storedProgress: unknown): ProgressCheck;
}

/** Data the server stored itself no longer matches the game's rules: a server fault, never the client's. */
export class CorruptStoredDataError extends Error {
  override name = "CorruptStoredDataError";
}

/** What each game's rules need from the Worker to check new moves, such as the bundled Guesswork guess list. */
const moveDeps: { [G in GameSlug]: MoveDepsOf<G> } = {
  "word-guess": { isValidGuess: isValidWordGuess },
  anagram: undefined,
  target: undefined,
  "sum-strike": undefined,
  sudoku: undefined,
  "number-cross": undefined,
};

function adapt<Puzzle, Progress, Outcome, MoveDeps, PublicPuzzle>(
  rules: GameRules<Puzzle, Progress, Outcome, MoveDeps, PublicPuzzle>,
  deps: MoveDeps,
): GameAdapter {
  function parseSavedProgress(puzzle: PublicPuzzle, storedProgress: unknown): Progress {
    const stored = rules.parseStoredProgress(puzzle, storedProgress);
    if (stored === undefined) throw new CorruptStoredDataError("A saved play's progress no longer parses");
    return stored;
  }

  return {
    parseDefinition(definition) {
      const puzzle = rules.parsePuzzle(definition);
      return puzzle === undefined ? undefined : { definition: puzzle, repeatKey: rules.repeatKeyOf(puzzle) };
    },
    checkProgress(definition, snapshot, storedProgress) {
      const puzzle = rules.parsePuzzle(definition);
      if (puzzle === undefined) throw new CorruptStoredDataError("A published puzzle definition no longer parses");
      // Reading progress and outcomes needs only what players get of the puzzle, as in the browser.
      const publicPuzzle = rules.publicDefinition(puzzle);
      const saved = storedProgress === undefined ? undefined : parseSavedProgress(publicPuzzle, storedProgress);
      const checked = rules.validateProgress(publicPuzzle, snapshot, saved, deps);
      if (checked === undefined) return { accepted: false, reason: "invalid_progress" };
      const progress =
        saved !== undefined && rules.mergeProgress ? rules.mergeProgress(publicPuzzle, saved, checked) : checked;
      if (saved === undefined && !rules.hasStarted(progress)) return { accepted: false, reason: "no_moves" };
      if (saved !== undefined && !rules.extendsProgress(saved, progress)) {
        return { accepted: false, reason: "progress_rewound" };
      }
      const outcome = rules.outcomeOf(publicPuzzle, progress);
      return {
        accepted: true,
        state: {
          progress,
          finished: rules.isFinished(outcome),
          outcome,
          countsTowardStreak: rules.countsTowardStreak(outcome),
        },
      };
    },
  };
}

const adaptersBySlug: { [G in GameSlug]: GameAdapter } = {
  "word-guess": adapt(gameRules["word-guess"], moveDeps["word-guess"]),
  anagram: adapt(gameRules.anagram, moveDeps.anagram),
  target: adapt(gameRules.target, moveDeps.target),
  "sum-strike": adapt(gameRules["sum-strike"], moveDeps["sum-strike"]),
  sudoku: adapt(gameRules.sudoku, moveDeps.sudoku),
  "number-cross": adapt(gameRules["number-cross"], moveDeps["number-cross"]),
};

export function adapterFor<G extends GameSlug>(game: G): GameAdapter {
  return adaptersBySlug[game];
}
