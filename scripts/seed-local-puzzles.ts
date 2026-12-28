/**
 * Publishes generated puzzles to the local D1 database, from each game's first puzzle until a week from today,
 * so the UI can be developed without the daily Cron Trigger. Safe to re-run: existing puzzles are kept.
 *
 *   pnpm db:seed:local
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { games } from "../games/catalog";
import { createPuzzleMakers, findScheduleProblems, generateSchedule, type ScheduledPuzzle } from "../generator/puzzles";
import { loadWordLists } from "../generator/words/word-lists";
import { puzzleNumber } from "../server/puzzles/puzzle-number";
import { addDays, daysBetween, toCalendarDate } from "../server/shared/calendar-date";
import { newUlid } from "../server/shared/ulid";

const DAYS_AHEAD = 7;

function generateSeedPuzzles(): ScheduledPuzzle[] {
  const makers = createPuzzleMakers(loadWordLists());
  const lastDate = addDays(toCalendarDate(new Date()), DAYS_AHEAD);
  const puzzles = games.flatMap((game) => {
    const days = daysBetween(game.firstPuzzleDate, lastDate) + 1;
    return generateSchedule(makers[game.slug], game.slug, game.firstPuzzleDate, days);
  });
  const problems = findScheduleProblems(makers, puzzles);
  if (problems.length > 0) throw new Error(`Generated puzzles are invalid:\n${problems.join("\n")}`);
  return puzzles;
}

function insertStatement(puzzle: ScheduledPuzzle, createdAt: string): string {
  const values = [
    newUlid(),
    puzzle.game,
    puzzle.date,
    puzzleNumber(puzzle.game, puzzle.date),
    JSON.stringify(puzzle.definition),
    puzzle.generatorVersion,
    createdAt,
  ].map((value) => (typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`));
  return `INSERT OR IGNORE INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at) VALUES (${values.join(", ")});`;
}

function executeLocally(sql: string) {
  const file = join(mkdtempSync(join(tmpdir(), "dailies-seed-")), "seed.sql");
  writeFileSync(file, sql);
  execFileSync("wrangler", ["d1", "execute", "DB", "--local", "--file", file, "--config", "wrangler.jsonc"], {
    stdio: "inherit",
  });
}

const createdAt = new Date().toISOString();
const puzzles = generateSeedPuzzles();
executeLocally(puzzles.map((puzzle) => insertStatement(puzzle, createdAt)).join("\n"));
console.log(`Seeded ${puzzles.length} puzzles (existing puzzles were kept).`);
