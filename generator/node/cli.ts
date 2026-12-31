/**
 * PUZZLE_SEED_SECRET=... pnpm puzzles:generate --game <slug> --from YYYY-MM-DD --days N [--earlier <file.json>]
 *   Prints a JSON array of validated puzzles. The secret seeds generation (see `createPuzzleSeeder`).
 *   Note on determinism: because each pick filters out earlier repeat keys before indexing into the remaining pool,
 *   the generated puzzle for a date depends on the set of repeat keys already published before it. Pass `--earlier`
 *   with a JSON array of earlier `ScheduledPuzzle` objects (or repeat-key strings) to reproduce production schedules
 *   past day 1.
 * pnpm puzzles:validate <file.json>
 *   Validates a JSON array of puzzles (as printed by puzzles:generate).
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { findGame, type GameSlug, games } from "../../games/catalog";
import { repeatKeyOf } from "../../games/rules";
import { addDays, datesBetween, isCalendarDate } from "../../server/shared/calendar-date";
import {
  createPuzzleMakers,
  findScheduleProblems,
  generateSchedule,
  type ScheduledPuzzle,
  validPuzzlesOf,
} from "../puzzles";
import { createPuzzleSeeder } from "../seeded-random";
import { diskDataFiles } from "./disk-data-files";

const GAME_SLUGS = games.map((game) => game.slug).join("|");
const GENERATE_USAGE = `Usage: puzzles:generate --game <${GAME_SLUGS}> --from YYYY-MM-DD --days N [--earlier <file.json>]`;
const VALIDATE_USAGE = "Usage: puzzles:validate <file.json>";

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (command === "generate") return generate(rest);
  if (command === "validate") return validate(rest);
  console.error(
    `Usage: cli.ts generate --game <${GAME_SLUGS}> --from YYYY-MM-DD --days N [--earlier <file.json>] | validate <file.json>`,
  );
  return 2;
}

async function generate(args: string[]): Promise<number> {
  let values: { game?: string; from?: string; days?: string; earlier?: string };
  try {
    ({ values } = parseArgs({
      args,
      options: {
        game: { type: "string" },
        from: { type: "string" },
        days: { type: "string", default: "1" },
        earlier: { type: "string" },
      },
    }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(GENERATE_USAGE);
    return 2;
  }
  const game = findGame(values.game ?? "");
  const days = Number(values.days);
  if (!game || !isCalendarDate(values.from) || !Number.isInteger(days) || days < 1) {
    console.error(GENERATE_USAGE);
    return 2;
  }
  let earlierKeys = new Set<string>();
  if (values.earlier) {
    const loaded = loadEarlierKeys(values.earlier, game.slug);
    if (!loaded) return 2;
    earlierKeys = loaded;
  }
  const seeder = await createPuzzleSeeder(process.env.PUZZLE_SEED_SECRET ?? "");
  const dates = datesBetween(values.from, addDays(values.from, days - 1));
  const schedule = await generateSchedule(
    createPuzzleMakers(diskDataFiles)[game.slug],
    seeder,
    game.slug,
    dates,
    earlierKeys,
  );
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
    console.error(VALIDATE_USAGE);
    return 2;
  }
  const puzzles = readScheduledPuzzleArray(file);
  if (!puzzles) return 2;
  if (reportProblems(await findScheduleProblems(createPuzzleMakers(diskDataFiles), puzzles))) return 1;
  console.error(`${puzzles.length} puzzles are valid`);
  return 0;
}

function readJsonFile(file: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(readFileSync(file, "utf8")) as unknown };
  } catch (error) {
    console.error(`Failed to read JSON from ${file}: ${error instanceof Error ? error.message : String(error)}`);
    return { ok: false };
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readScheduledPuzzleArray(file: string): ScheduledPuzzle[] | undefined {
  const parsed = readJsonFile(file);
  if (!parsed.ok) return undefined;
  if (!Array.isArray(parsed.value) || !parsed.value.every(isPlainObject)) {
    console.error(`${file} must contain a JSON array of scheduled puzzle objects`);
    return undefined;
  }
  return parsed.value as unknown as ScheduledPuzzle[];
}

function loadEarlierKeys(file: string, game: GameSlug): Set<string> | undefined {
  const parsed = readJsonFile(file);
  if (!parsed.ok) return undefined;
  if (!Array.isArray(parsed.value)) {
    console.error(`${file} must contain a JSON array of earlier puzzles or repeat-key strings`);
    return undefined;
  }
  const keys = new Set<string>();
  for (const item of parsed.value) {
    if (typeof item === "string") {
      keys.add(item);
    } else if (isPlainObject(item)) {
      if (item.game !== undefined && item.game !== game) continue;
      const key = repeatKeyOf(game, item.definition);
      if (key !== undefined) keys.add(key);
    } else {
      console.error(`${file} entries must be repeat-key strings or scheduled puzzle objects`);
      return undefined;
    }
  }
  return keys;
}

function reportProblems(problems: string[]): boolean {
  for (const problem of problems) console.error(problem);
  return problems.length > 0;
}

process.exitCode = await main(process.argv.slice(2));
