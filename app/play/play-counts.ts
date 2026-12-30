import type { ProgressRules } from "../../games/game-rules";

/** True once a play has done enough to count toward the daily streak, from which point how everyone did shows. */
export function playCounts<Puzzle, Progress>(
  rules: ProgressRules<Puzzle, Progress>,
  puzzle: Puzzle,
  progress: Progress,
): boolean {
  return rules.countsTowardStreak(rules.outcomeOf(puzzle, progress));
}
