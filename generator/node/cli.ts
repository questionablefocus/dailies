/**
 * PUZZLE_SEED_SECRET=... pnpm puzzles:generate --game <slug> --from YYYY-MM-DD --days N
 *   Prints a JSON array of validated puzzles. The secret seeds generation (see `createPuzzleSeeder`).
 * pnpm puzzles:validate <file.json>
 *   Validates a JSON array of puzzles (as printed by puzzles:generate).
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { findGame } from "../../games/catalog";
import { addDays, datesBetween, isCalendarDate } from "../../server/shared/calendar-date";
import {
  createPuzzleMakers,
  findScheduleProblems,
  generateSchedule,
  type ScheduledPuzzle,
  validPuzzlesOf,
} from "../puzzles";
import { createPuzzleSeeder } from "../seeded-random";
import { loadPuzzleSources } from "./load-word-lists";

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (command === "generate") return generate(rest);
  if (command === "validate") return validate(rest);
  console.error("Usage: cli.ts generate --game <slug> --from YYYY-MM-DD --days N | validate <file.json>");
  return 2;
}

async function generate(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: { game: { type: "string" }, from: { type: "string" }, days: { type: "string", default: "1" } },
  });
  const game = findGame(values.game ?? "");
  const days = Number(values.days);
  if (!game || !isCalendarDate(values.from) || !Number.isInteger(days) || days < 1) {
    console.error("Usage: puzzles:generate --game <word-guess|anagram> --from YYYY-MM-DD --days N");
    return 2;
  }
  const seeder = await createPuzzleSeeder(process.env.PUZZLE_SEED_SECRET ?? "");
  const dates = datesBetween(values.from, addDays(values.from, days - 1));
  const schedule = await generateSchedule(createPuzzleMakers(loadPuzzleSources())[game.slug], seeder, game.slug, dates);
  const problems = schedule.flatMap((generated) =>
    generated.status === "invalid" ? generated.problems.map((problem) => `${generated.date}: ${problem}`) : [],
  );
  if (reportProblems(problems)) return 1;
  console.log(JSON.stringify(validPuzzlesOf(schedule), null, 2));
  return 0;
}

async function validate(args: string[]): Promise<number> {
  const [file] = args;
  if (!file) {
    console.error("Usage: puzzles:validate <file.json>");
    return 2;
  }
  const puzzles = JSON.parse(readFileSync(file, "utf8")) as ScheduledPuzzle[];
  if (reportProblems(await findScheduleProblems(createPuzzleMakers(loadPuzzleSources()), puzzles))) return 1;
  console.error(`${puzzles.length} puzzles are valid`);
  return 0;
}

function reportProblems(problems: string[]): boolean {
  for (const problem of problems) console.error(problem);
  return problems.length > 0;
}

process.exitCode = await main(process.argv.slice(2));
