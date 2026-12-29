import { repeatKeyOf, type TargetPuzzle } from "../../games/target/puzzle";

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

/** SQL that makes the fixture a date's Target puzzle in the local database, clearing that puzzle's earlier plays. */
export function targetFixtureSql(date: string): string {
  const definition = JSON.stringify(TARGET_FIXTURE).replaceAll("'", "''");
  const repeatKey = repeatKeyOf(TARGET_FIXTURE);
  const puzzleOnDate = `SELECT id FROM puzzles WHERE game = 'target' AND puzzle_date = '${date}'`;
  return [
    `DELETE FROM plays WHERE puzzle_id IN (${puzzleOnDate});`,
    `UPDATE puzzles SET definition = '${definition}', repeat_key = '${repeatKey}' WHERE game = 'target' AND puzzle_date = '${date}' AND NOT EXISTS (SELECT 1 FROM puzzles WHERE game = 'target' AND repeat_key = '${repeatKey}' AND puzzle_date <> '${date}');`,
  ].join(" ");
}
