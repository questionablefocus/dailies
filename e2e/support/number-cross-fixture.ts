import { readFileSync } from "node:fs";

import { gameBySlug } from "../../games/catalog";
import { type Size, sizeOn } from "../../games/number-cross/puzzle";
import { readNumberCrossPool } from "../../generator/number-cross/pool";
import { addDays, daysBetween } from "../../server/shared/calendar-date";

const LAYOUT_SIZES = ["small", "large"] as const satisfies readonly Size[];

/**
 * The dates the layout tests open a Small and a Large Number Cross on, whatever today's size: the latest of the last
 * six days with that size, which a week always has, inside the free window.
 */
export function layoutFixtureDates(today: string): Record<(typeof LAYOUT_SIZES)[number], string> {
  const pastDays = [1, 2, 3, 4, 5, 6].map((days) => addDays(today, -days));
  const latestOf = (size: Size) => pastDays.find((date) => sizeOn(date) === size)!;
  return { small: latestOf("small"), large: latestOf("large") };
}

/**
 * SQL that makes the first Small and Large pool puzzles those dates' Number Cross puzzles in the local database,
 * clearing their plays. Before the game's first day there's no puzzle to replace, so the row is added, numbered as the
 * catalog numbers it; each copy gets its own repeat key, since repeat keys are unique per game.
 */
export function numberCrossLayoutFixturesSql(today: string): string {
  const pool = readNumberCrossPool(readFileSync("data/number-cross/pool.txt", "utf8"));
  const dates = layoutFixtureDates(today);
  return LAYOUT_SIZES.flatMap((size) => {
    const date = dates[size];
    const definition = JSON.stringify(pool.puzzleFor(pool.repeatKeysOf(size)[0]!)).replaceAll("'", "''");
    const number = daysBetween(gameBySlug["number-cross"].firstPuzzleDate, date) + 1;
    return [
      `DELETE FROM plays WHERE puzzle_id IN (SELECT id FROM puzzles WHERE game = 'number-cross' AND puzzle_date = '${date}');`,
      `INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at, repeat_key)
       VALUES ('e2e-number-cross-${date}', 'number-cross', '${date}', ${number}, '${definition}', 'e2e', '', 'e2e-layout:${date}')
       ON CONFLICT (game, puzzle_date) DO UPDATE SET definition = excluded.definition, repeat_key = excluded.repeat_key;`,
    ];
  }).join(" ");
}
