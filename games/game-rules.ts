import type { GameSlug } from "./catalog";

/**
 * Word lists a game checks new moves against. They're bundled into the Worker, not the rules, so `games/` stays free
 * of IO; the server passes them in. Saved moves are never re-checked against them, so a word-list change can't break a
 * play in progress.
 */
export interface MoveWordLists {
  isValidWordGuess(word: string): boolean;
}

/**
 * One game's rules: everything the server, the generator and the browser need to know about a game's puzzles, progress
 * and outcomes. Each `games/<game>/index.ts` exports one, and `games/catalog.ts` lists them. Every read of untrusted or
 * stored data returns undefined when it isn't valid.
 */
export interface GameRules<Puzzle, Progress, Outcome> {
  game: GameSlug;

  /** The puzzle, if a stored or submitted definition has the shape this game's puzzles need. */
  parsePuzzle(definition: unknown): Puzzle | undefined;
  /** What may never repeat across the game's puzzles, such as the Guesswork answer. */
  repeatKeyOf(puzzle: Puzzle): string;

  /** Progress before the player's first move. */
  startProgress(): Progress;
  /** True once the player has made a move; a play with none is never saved. */
  hasStarted(progress: Progress): boolean;
  /**
   * Replays a client's progress snapshot through the rules and returns the progress to save. Moves already in `saved`
   * were checked when they were made, so they stay valid even if a word list changes.
   */
  validateProgress(
    puzzle: Puzzle,
    snapshot: unknown,
    saved: Progress | undefined,
    wordLists: MoveWordLists,
  ): Progress | undefined;
  /**
   * Progress saved earlier, on the server or in a browser: its shape and the puzzle's own rules, but not the word
   * lists, which can change between deploys without making saved plays unreadable.
   */
  parseStoredProgress(puzzle: Puzzle, stored: unknown): Progress | undefined;
  /** True when `next` only adds to `saved`, never rewriting what was already played. */
  extendsProgress(saved: Progress, next: Progress): boolean;
  /**
   * Combines progress made in two places (another tab or device, or offline), for games where that can't clash: the
   * server merges every save into the saved progress with it. Games without it keep one or the other.
   */
  mergeProgress?(puzzle: Puzzle, saved: Progress, other: Progress): Progress;

  /** How a play stands, as stored with it and read by stats and pages. */
  outcomeOf(puzzle: Puzzle, progress: Progress): Outcome;
  /** An outcome stored earlier, if it has the shape this game's outcomes have. */
  parseOutcome(stored: unknown): Outcome | undefined;
  /** True once nothing more can be played. */
  isFinished(outcome: Outcome): boolean;
  /** True once the play has done enough to count toward the daily streak. */
  countsTowardStreak(outcome: Outcome): boolean;

  /** A spoiler-free summary to share, or undefined while there's nothing to share yet. */
  shareText(puzzleNumber: number, puzzle: Puzzle, progress: Progress): string | undefined;
}

/** The rules the browser's daily puzzle kit needs to read and keep a player's progress. */
export type ProgressRules<Puzzle, Progress> = Pick<
  GameRules<Puzzle, Progress, unknown>,
  "game" | "parsePuzzle" | "startProgress" | "parseStoredProgress" | "extendsProgress" | "mergeProgress"
>;

/** The progress from a replay that says why it refused, or undefined if it was refused. */
export function progressIfValid<Progress>(
  replay: { valid: true; progress: Progress } | { valid: false },
): Progress | undefined {
  return replay.valid ? replay.progress : undefined;
}
