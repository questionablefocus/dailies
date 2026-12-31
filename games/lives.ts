/**
 * Three lives and a restart, for games where a wrong move costs a life and losing every life locks the board until the
 * player restarts (Sum Strike and Number Cross). A game supplies its move log's `boardOf` and `isFull` and how to tell
 * its board is solved; this owns the lives, counting restarts, where a play stands, the outcome those games share and
 * the parts of the share text and the friends' summary about lives.
 */

import { pluralise } from "./counts";
import type { MoveLogProgress } from "./move-log";
import { isIntBetween, isRecord } from "./parse";

export const LIVES = 3;

/** A move in a lives game's log, where a restart is `{ action: "restart" }`. */
interface MoveWithAction {
  action: string;
}

/** A board in the current attempt (since the last restart), with the mistakes made in it. */
interface BoardWithMistakes {
  mistakes: number;
}

/** Where a play stands: still playing, locked until a restart, out of moves for good, or solved. */
export type LivesPhase = "playing" | "out-of-lives" | "out-of-moves" | "solved";

/** What every lives game's outcome holds. Stored as JSON in `plays.outcome`, with any fields of the game's own. */
export interface LivesOutcome {
  solved: boolean;
  /** Mistakes in the current attempt, since the last restart. */
  mistakes: number;
  restarts: number;
}

/** What a lives game gives: its move log's `boardOf` and `isFull`, and how to tell its board is solved. */
export interface LivesGame<Puzzle, Move extends MoveWithAction, Board extends BoardWithMistakes> {
  boardOf(puzzle: Puzzle, progress: MoveLogProgress<Move>): Board;
  isFull(progress: MoveLogProgress<Move>): boolean;
  isSolved(board: Board): boolean;
}

/** Lives left after some mistakes in one attempt, such as a board's or an outcome's. */
export function livesLeft(mistakes: number): number {
  return LIVES - mistakes;
}

/** How many times the player has restarted. */
export function restartsIn(progress: MoveLogProgress<MoveWithAction>): number {
  return progress.moves.filter((move) => move.action === "restart").length;
}

/** No mistake at all: none in the current attempt, and no restart after losing every life in an earlier one. */
export function isMistakeFree(outcome: LivesOutcome): boolean {
  return outcome.mistakes === 0 && outcome.restarts === 0;
}

/** The lives fields of an outcome stored earlier, if they have the right shape. */
export function parseLivesOutcome(stored: unknown): LivesOutcome | undefined {
  if (!isRecord(stored)) return undefined;
  const { solved, mistakes, restarts } = stored;
  if (typeof solved !== "boolean" || !isIntBetween(mistakes, 0, LIVES) || !isIntBetween(restarts, 0)) return undefined;
  if (solved && mistakes === LIVES) return undefined;
  return { solved, mistakes, restarts };
}

/** The lives left then lost in the solving attempt, such as "💜💜🤍" for `heart` 💜 after one mistake. */
export function livesAsHearts(mistakes: number, heart: string): string {
  return heart.repeat(LIVES - mistakes) + "🤍".repeat(mistakes);
}

/** What a share text or summary adds for restarts: nothing, " · 1 restart" or " · 3 restarts". */
export function restartsSuffix(restarts: number): string {
  if (restarts === 0) return "";
  return ` · ${pluralise(restarts, "restart")}`;
}

/** What friends get of a solved lives game's play: the lives fields alone, without a game's own (Number Cross's size). */
export function livesOutcomeForFriends({ solved, mistakes, restarts }: LivesOutcome): LivesOutcome {
  return { solved, mistakes, restarts };
}

/**
 * A solved lives game's play (Sum Strike, Number Cross) as friends see it: "Solved · 2 lives left", with its restarts
 * as the share text has them ("Solved · 3 lives left · 4 restarts"), so a restarted solve never reads as a perfect one.
 */
export function summarizeLivesOutcome(outcome: LivesOutcome): string {
  return `Solved · ${pluralise(livesLeft(outcome.mistakes), "life", "lives")} left${restartsSuffix(outcome.restarts)}`;
}

export function createLives<Puzzle, Move extends MoveWithAction, Board extends BoardWithMistakes>(
  game: LivesGame<Puzzle, Move, Board>,
) {
  /** Where a play stands. A play at the move cap is out of moves even when out of lives too, since a restart is a move. */
  function phaseOf(puzzle: Puzzle, progress: MoveLogProgress<Move>): LivesPhase {
    const board = game.boardOf(puzzle, progress);
    if (game.isSolved(board)) return "solved";
    if (game.isFull(progress)) return "out-of-moves";
    return livesLeft(board.mistakes) === 0 ? "out-of-lives" : "playing";
  }

  /** The solve, this attempt's mistakes and the restarts. */
  function outcomeOf(puzzle: Puzzle, progress: MoveLogProgress<Move>): LivesOutcome {
    const board = game.boardOf(puzzle, progress);
    return { solved: game.isSolved(board), mistakes: board.mistakes, restarts: restartsIn(progress) };
  }

  return { phaseOf, outcomeOf };
}
