/**
 * pnpm puzzles:generate --game <slug> --from YYYY-MM-DD --days N
 *   Prints a JSON array of validated puzzles.
 * pnpm puzzles:validate <file.json>
 *   Validates a JSON array of puzzles (as printed by puzzles:generate).
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { findGame } from "../games/catalog";
import { createPuzzleMakers, findScheduleProblems, generateSchedule, type ScheduledPuzzle } from "./puzzles";
import { loadWordLists } from "./words/word-lists";

function main(argv: string[]): number {
  const [command, ...rest] = argv;
  if (command === "generate") return generate(rest);
  if (command === "validate") return validate(rest);
  console.error("Usage: cli.ts generate --game <slug> --from YYYY-MM-DD --days N | validate <file.json>");
  return 2;
}

function generate(args: string[]): number {
  const { values } = parseArgs({
    args,
    options: { game: { type: "string" }, from: { type: "string" }, days: { type: "string", default: "1" } },
  });
  const game = findGame(values.game ?? "");
  const days = Number(values.days);
  if (!game || !values.from || !Number.isInteger(days) || days < 1) {
    console.error("Usage: puzzles:generate --game <word-guess|anagram> --from YYYY-MM-DD --days N");
    return 2;
  }
  const makers = createPuzzleMakers(loadWordLists());
  const schedule = generateSchedule(makers[game.slug], game.slug, values.from, days);
  if (reportProblems(findScheduleProblems(makers, schedule))) return 1;
  console.log(JSON.stringify(schedule, null, 2));
  return 0;
}

function validate(args: string[]): number {
  const [file] = args;
  if (!file) {
    console.error("Usage: puzzles:validate <file.json>");
    return 2;
  }
  const puzzles = JSON.parse(readFileSync(file, "utf8")) as ScheduledPuzzle[];
  const makers = createPuzzleMakers(loadWordLists());
  if (reportProblems(findScheduleProblems(makers, puzzles))) return 1;
  console.error(`${puzzles.length} puzzles are valid`);
  return 0;
}

function reportProblems(problems: string[]): boolean {
  for (const problem of problems) console.error(problem);
  return problems.length > 0;
}

process.exitCode = main(process.argv.slice(2));
