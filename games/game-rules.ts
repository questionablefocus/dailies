import type { GameSlug } from "./catalog";

/**
 * One game's rules: everything the server, the generator and the browser need to know about a game's puzzles, progress
 * and outcomes. Each `games/<game>/index.ts` exports one, and `games/rules.ts` lists them. Every read of untrusted or
 * stored data returns undefined when it isn't valid.
 *
 * `MoveDeps` is what checking new moves needs from outside the rules, such as Guesswork's valid-guess list, which is
 * bundled into the Worker so `games/` stays free of IO. Games that need nothing leave it `void`.
 *
 * `PublicPuzzle` is the part of a puzzle players get (see `publicDefinition`). Everything the browser calls takes it.
 */
export interface GameRules<Puzzle, Progress, Outcome, MoveDeps = void, PublicPuzzle = Puzzle> {
  game: GameSlug;

  /** The puzzle, if a stored or submitted definition has the shape this game's puzzles need. */
  parsePuzzle(definition: unknown): Puzzle | undefined;
  /** What may never repeat across the game's puzzles, such as the Guesswork answer. */
  repeatKeyOf(puzzle: Puzzle): string;
  /**
   * What players get of a puzzle, in the API and on its page: a game leaves out what play doesn't need, such as a
   * solution nothing shows. Sending the whole puzzle (such as the Guesswork answer, for offline play) is a choice.
   */
  publicDefinition(puzzle: Puzzle): PublicPuzzle;

  /** Progress before the player's first move. */
  startProgress(): Progress;
  /** True once the player has made a move; a play with none is never saved. */
  hasStarted(progress: Progress): boolean;
  /**
   * Replays a client's progress snapshot through the rules and returns the progress to save. Moves already in `saved`
   * were checked when they were made, so they stay valid even if a word list changes.
   */
  validateProgress(
    puzzle: PublicPuzzle,
    snapshot: unknown,
    saved: Progress | undefined,
    deps: MoveDeps,
  ): Progress | undefined;
  /**
   * Progress saved earlier, on the server or in a browser: its shape and the puzzle's own rules, but not the word
   * lists, which can change between deploys without making saved plays unreadable.
   */
  parseStoredProgress(puzzle: PublicPuzzle, stored: unknown): Progress | undefined;
  /** True when `next` only adds to `saved`, never rewriting what was already played. */
  extendsProgress(saved: Progress, next: Progress): boolean;
  /**
   * Combines progress made in two places (another tab or device, or offline), for games where that can't clash: the
   * server merges every save into the saved progress with it. Games without it keep one or the other.
   */
  mergeProgress?(puzzle: PublicPuzzle, saved: Progress, other: Progress): Progress;

  /** How a play stands, as stored with it and read by stats and pages. */
  outcomeOf(puzzle: PublicPuzzle, progress: Progress): Outcome;
  /** An outcome stored earlier, if it has the shape this game's outcomes have. */
  parseOutcome(stored: unknown): Outcome | undefined;
  /** True once the play is finished for the day (a game may let the player carry on after, as Wordsmith does). */
  isFinished(outcome: Outcome): boolean;
  /** True once the play has done enough to count toward the daily streak. */
  countsTowardStreak(outcome: Outcome): boolean;
}

/**
 * The rules the browser's daily puzzle kit needs to read and keep a player's progress, and to tell when the play
 * counts (to show how everyone did). They only see the public puzzle.
 */
export type ProgressRules<PublicPuzzle, Progress, Outcome = unknown> = Pick<
  GameRules<unknown, Progress, Outcome, unknown, PublicPuzzle>,
  | "game"
  | "startProgress"
  | "parseStoredProgress"
  | "extendsProgress"
  | "mergeProgress"
  | "outcomeOf"
  | "countsTowardStreak"
>;

/** The progress from a replay that says why it refused, or undefined if it was refused. */
export function progressIfValid<Progress>(
  replay: { valid: true; progress: Progress } | { valid: false },
): Progress | undefined {
  return replay.valid ? replay.progress : undefined;
}
