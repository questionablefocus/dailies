import type { TargetPuzzle } from "../../games/target/puzzle";

/**
 * A Target puzzle from the pool with two pairs of equal numbers (9, 9 and 8, 8), so two steps in a row can read the
 * same ("9 + 8 = 17" twice). The e2e setup makes it today's Target puzzle, so tests that need that can count on it.
 */
export const TARGET_FIXTURE: TargetPuzzle = {
  numbers: [50, 9, 9, 8, 8, 4],
  target: 153,
  par: 3,
  solution: [
    { left: 1, operator: "+", right: 3 },
    { left: 6, operator: "*", right: 2 },
  ],
};

/**
 * SQL that makes the fixture a date's Target puzzle in the local database, clearing that puzzle's earlier plays. Each
 * date's copy gets its own repeat key, since repeat keys are unique per game: the fixture can sit on today in UTC and in
 * this machine's time zone, and on earlier days left from earlier runs, at once.
 */
export function targetFixtureSql(date: string): string {
  const definition = JSON.stringify(TARGET_FIXTURE).replaceAll("'", "''");
  const puzzleOnDate = `SELECT id FROM puzzles WHERE game = 'target' AND puzzle_date = '${date}'`;
  return [
    `DELETE FROM plays WHERE puzzle_id IN (${puzzleOnDate});`,
    `UPDATE puzzles SET definition = '${definition}', repeat_key = 'e2e-fixture:${date}' WHERE game = 'target' AND puzzle_date = '${date}';`,
  ].join(" ");
}
