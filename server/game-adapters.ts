import { type GameSlug, games } from "../games/catalog";
import type { GameRules } from "../games/game-rules";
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

/** The word lists bundled into the Worker, for games that check new moves against them. */
const bundledWordLists = { isValidWordGuess };

function adapt(rules: GameRules<unknown, unknown, unknown>): GameAdapter {
  function parseSavedProgress(puzzle: unknown, storedProgress: unknown): unknown {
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
      const saved = storedProgress === undefined ? undefined : parseSavedProgress(puzzle, storedProgress);
      const checked = rules.validateProgress(puzzle, snapshot, saved, bundledWordLists);
      if (checked === undefined) return { accepted: false, reason: "invalid_progress" };
      const progress =
        saved !== undefined && rules.mergeProgress ? rules.mergeProgress(puzzle, saved, checked) : checked;
      if (saved === undefined && !rules.hasStarted(progress)) return { accepted: false, reason: "no_moves" };
      if (saved !== undefined && !rules.extendsProgress(saved, progress)) {
        return { accepted: false, reason: "progress_rewound" };
      }
      const outcome = rules.outcomeOf(puzzle, progress);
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

const gameAdapters = new Map(games.map((game) => [game.slug, adapt(game.rules)]));

export function adapterFor(game: GameSlug): GameAdapter {
  const adapter = gameAdapters.get(game);
  if (!adapter) throw new Error(`No rules for the game "${game}"`);
  return adapter;
}
