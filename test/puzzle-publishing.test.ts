import { createExecutionContext, createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

import { parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import { earliestFirstPuzzleDate, type GameSlug, games } from "../games/catalog";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";
import { createPuzzleMakers, findScheduleProblems } from "../generator/puzzles";
import { createPuzzleSeeder } from "../generator/seeded-random";
import { createServices } from "../server/services";
import { addDays, daysBetween } from "../server/shared/calendar-date";
import { bundledWordLists } from "../server/word-lists";
import worker from "../workers/app";

interface PublishedRow {
  game: GameSlug;
  date: string;
  number: number;
  definition: unknown;
  generatorVersion: string;
}

/** The day the first hourly run in production could publish. */
const FIRST_PUZZLE_DAY = earliestFirstPuzzleDate();

/** Runs the Worker's own scheduled export, as the hourly Cron Trigger would at `instant`. */
async function runHourlyCronAt(instant: string, workerEnv: Env = env) {
  const controller = createScheduledController({ scheduledTime: new Date(instant), cron: "0 * * * *" });
  await worker.scheduled(controller, workerEnv, createExecutionContext());
}

async function publishedPuzzles(game: GameSlug): Promise<PublishedRow[]> {
  const { results } = await env.DB.prepare(
    "SELECT game, puzzle_date, number, definition, generator_version FROM puzzles WHERE game = ? ORDER BY puzzle_date",
  )
    .bind(game)
    .all<{ game: GameSlug; puzzle_date: string; number: number; definition: string; generator_version: string }>();
  return results.map((row) => ({
    game: row.game,
    date: row.puzzle_date,
    number: row.number,
    definition: JSON.parse(row.definition),
    generatorVersion: row.generator_version,
  }));
}

function datesOf(puzzles: PublishedRow[]) {
  return { first: puzzles[0]?.date, last: puzzles.at(-1)?.date, count: puzzles.length };
}

describe("the hourly puzzle publishing run", () => {
  it.each(games)("publishes $name from its first day through 14 days ahead, numbered from #1", async (game) => {
    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const puzzles = await publishedPuzzles(game.slug);
    const lastDay = addDays(FIRST_PUZZLE_DAY, 14);
    const count = daysBetween(game.firstPuzzleDate, lastDay) + 1;
    expect(datesOf(puzzles)).toEqual({ first: game.firstPuzzleDate, last: lastDay, count });
    expect(puzzles.map((puzzle) => puzzle.number)).toEqual(Array.from({ length: count }, (_, index) => index + 1));
  });

  it("still publishes yesterday's puzzle, which is today west of UTC, when the first run is after midnight UTC", async () => {
    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, 1)}T05:00:00Z`);

    const puzzles = await publishedPuzzles("word-guess");
    expect(puzzles[0]).toMatchObject({ date: FIRST_PUZZLE_DAY, number: 1 });
    expect(datesOf(puzzles)).toEqual({ first: FIRST_PUZZLE_DAY, last: addDays(FIRST_PUZZLE_DAY, 15), count: 16 });
  });

  it("publishes only puzzles that pass validation, never repeating an answer or a letter set", async () => {
    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, 7)}T13:00:00Z`);

    const wordGuess = await publishedPuzzles("word-guess");
    const anagram = await publishedPuzzles("anagram");

    expect(findScheduleProblems(createPuzzleMakers(bundledWordLists()), [...wordGuess, ...anagram])).toEqual([]);
    const answers = wordGuess.map((puzzle) => parseWordGuessPuzzle(puzzle.definition)?.answer);
    const letterSets = anagram.map((puzzle) => parseAnagramPuzzle(puzzle.definition)?.letters.join(""));
    expect(new Set(answers).size).toBe(answers.length);
    expect(new Set(letterSets).size).toBe(letterSets.length);
  });

  it("tops up only the missing days on later runs", async () => {
    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    const before = await publishedPuzzles("anagram");

    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T01:00:00Z`);
    expect(await publishedPuzzles("anagram")).toEqual(before);

    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, 7)}T13:00:00Z`);
    const after = await publishedPuzzles("anagram");
    expect(datesOf(after)).toMatchObject({ last: addDays(FIRST_PUZZLE_DAY, 21), count: before.length + 7 });
    expect(after.slice(0, before.length)).toEqual(before);
  });

  it("publishes nothing dated before a game's first puzzle day", async () => {
    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, -8)}T12:00:00Z`);

    expect(datesOf(await publishedPuzzles("word-guess"))).toEqual({
      first: FIRST_PUZZLE_DAY,
      last: addDays(FIRST_PUZZLE_DAY, 6),
      count: 7,
    });
  });

  it("fails, publishing nothing rather than guessable puzzles, when the seed secret is missing", async () => {
    const run = runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`, { ...env, PUZZLE_SEED_SECRET: "" });

    await expect(run).rejects.toThrow("PUZZLE_SEED_SECRET is not set");
    expect(await publishedPuzzles("word-guess")).toEqual([]);
    expect(await publishedPuzzles("anagram")).toEqual([]);
  });

  it("fails when a game's puzzles can't be published, publishing none of that game's and all of the other's", async () => {
    // Another puzzle already holds Guesswork #3, so the catalog refuses the batch that includes it.
    await env.DB.prepare(
      `INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at)
       VALUES ('01JZZZZZZZZZZZZZZZZZZZZZZZ', 'word-guess', '2099-01-01', 3, '{"answer":"crane"}', 'test', '')`,
    ).run();

    await expect(runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`)).rejects.toThrow(
      "Published 15 puzzles, skipped 15, 0 games failed",
    );

    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ count: 1, first: "2099-01-01" });
    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 15 });
  });

  it("fails when a game's generation throws, still publishing the other game", async () => {
    // Every Guesswork answer is already used, so the Guesswork generator has nothing left to pick.
    const answers = bundledWordLists().wordGuessAnswers;
    const insert = env.DB.prepare(
      `INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at)
       VALUES (?, 'word-guess', ?, ?, ?, 'test', '')`,
    );
    await env.DB.batch(
      answers.map((answer, index) =>
        insert.bind(`used-${index}`, addDays("2000-01-01", index), -index, JSON.stringify({ answer })),
      ),
    );

    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const run = runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const failure = await run.then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(AggregateError);
    expect(failure).toMatchObject({
      message: "Published 15 puzzles, skipped 0, 1 games failed",
      errors: [{ message: "Publishing word-guess failed", cause: { message: "Every Guesswork answer has been used" } }],
    });
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ cause: expect.objectContaining({ message: "Every Guesswork answer has been used" }) }),
    );
    logError.mockRestore();
    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 15 });
  });
});

describe("publishing a date range", () => {
  const range = { from: FIRST_PUZZLE_DAY, to: addDays(FIRST_PUZZLE_DAY, 4) };

  it("reports an outcome for every missing date, and nothing when no date is missing", async () => {
    const { publishing } = createServices(env);
    const seeder = await createPuzzleSeeder("test-seed-secret");

    const first = await publishing.publishMissing(range, seeder);
    const second = await publishing.publishMissing(range, seeder);

    expect(first.errors).toEqual([]);
    expect(first.outcomes).toHaveLength(10);
    expect(first.outcomes.every((outcome) => outcome.status === "published")).toBe(true);
    expect(second).toEqual({ outcomes: [], errors: [] });
  });
});
