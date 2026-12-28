import type { GameSlug } from "./catalog";

/**
 * A game's rules for reading a player's saved progress and moving it forward, shared by the server and the browser.
 * Each rule returns undefined for anything that isn't valid.
 */
export interface ProgressRules<Puzzle, Progress> {
  game: GameSlug;
  /** Progress before the player's first move. */
  startProgress(): Progress;
  /** The puzzle, if a stored definition has the shape this game's puzzles need. */
  parsePuzzle(definition: unknown): Puzzle | undefined;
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
}

/** The progress from a game's validation result, or undefined if it wasn't valid. */
export function validProgress<Progress>(
  validation: { valid: true; progress: Progress } | { valid: false },
): Progress | undefined {
  return validation.valid ? validation.progress : undefined;
}
