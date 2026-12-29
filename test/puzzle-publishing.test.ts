import { createExecutionContext, createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

import { parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import { earliestFirstPuzzleDate, type GameSlug, games } from "../games/catalog";
import { repeatKeyOf as targetRepeatKeyOf, parsePuzzle as parseTargetPuzzle } from "../games/target/puzzle";
import { parsePuzzle as parseWordGuessPuzzle } from "../games/word-guess/puzzle";
import { readAnagramPool } from "../generator/anagram/pool";
import type { DataFiles } from "../generator/data-files";
import { createPuzzleMakers, findScheduleProblems } from "../generator/puzzles";
import { createPuzzleSeeder } from "../generator/seeded-random";
import { readTargetPool, TARGET_POOL_PATH } from "../generator/target/pool";
import { WORD_GUESS_ANSWERS_FILE } from "../generator/word-guess/maker";
import { parseWordList } from "../generator/words/word-lists";
import { createPuzzlePublishing } from "../server/publishing/puzzle-publishing";
import { createServices } from "../server/services";
import { addDays, daysBetween } from "../server/shared/calendar-date";
import { RUNS_TO_FILL_WINDOW } from "../server/shared/publishing-pace";
import { bundledDataFiles } from "../server/word-lists";
import worker from "../workers/app";
import { puzzleCatalog } from "./support";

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

/** Runs the Cron Trigger as many times as it takes to fill an empty publishing window, as a fresh deploy would. */
async function runHourlyCronUntilWindowIsFull(instant: string) {
  for (let run = 0; run < RUNS_TO_FILL_WINDOW; run++) {
    // oxlint-disable-next-line no-await-in-loop -- runs happen one after another, an hour apart
    await runHourlyCronAt(instant);
  }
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

/** Data files that fail the run if any is read. */
const unreadableDataFiles: DataFiles = {
  read: (path) => Promise.reject(new Error(`read ${path}`)),
};

/** The bundled Guesswork answers, Wordsmith pool and Target pool, as the makers read them. */
async function bundledSources() {
  const answers = parseWordList(await bundledDataFiles.read(WORD_GUESS_ANSWERS_FILE));
  const targetPool = readTargetPool(await bundledDataFiles.read(TARGET_POOL_PATH));
  return { answers, pool: await readAnagramPool(bundledDataFiles), targetPool };
}

function targetRepeatKeysOf(puzzles: readonly PublishedRow[]): (string | undefined)[] {
  return puzzles.map((puzzle) => {
    const parsed = parseTargetPuzzle(puzzle.definition);
    return parsed && targetRepeatKeyOf(parsed);
  });
}

function datesOf(puzzles: PublishedRow[]) {
  return { first: puzzles[0]?.date, last: puzzles.at(-1)?.date, count: puzzles.length };
}

/** Stores earlier puzzles of a game (only their repeat keys matter here), dated long before any real puzzle. */
async function storeEarlierPuzzles(game: GameSlug, repeatKeys: readonly string[]) {
  const insert = env.DB.prepare(
    `INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at, repeat_key)
     VALUES (?, ?, ?, ?, '{}', 'test', '', ?)`,
  );
  await env.DB.batch(
    repeatKeys.map((repeatKey, index) =>
      insert.bind(`${game}-earlier-${index}`, game, addDays("2000-01-01", index), -index, repeatKey),
    ),
  );
}

describe("the hourly puzzle publishing run", () => {
  it("publishes at most two puzzles per game per run, earliest first", async () => {
    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    for (const game of games) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      expect(datesOf(await publishedPuzzles(game.slug))).toEqual({
        first: game.firstPuzzleDate,
        last: addDays(game.firstPuzzleDate, 1),
        count: 2,
      });
    }
  });

  it.each(games)(
    "fills $name from its first day through 14 days ahead over a few runs, numbered from #1",
    async (game) => {
      await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

      const puzzles = await publishedPuzzles(game.slug);
      const lastDay = addDays(FIRST_PUZZLE_DAY, 14);
      const count = daysBetween(game.firstPuzzleDate, lastDay) + 1;
      expect(datesOf(puzzles)).toEqual({ first: game.firstPuzzleDate, last: lastDay, count });
      expect(puzzles.map((puzzle) => puzzle.number)).toEqual(Array.from({ length: count }, (_, index) => index + 1));
    },
  );

  it("still publishes yesterday's puzzle, which is today west of UTC, when the first run is after midnight UTC", async () => {
    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, 1)}T05:00:00Z`);

    const puzzles = await publishedPuzzles("word-guess");
    expect(puzzles[0]).toMatchObject({ date: FIRST_PUZZLE_DAY, number: 1 });
    expect(datesOf(puzzles)).toMatchObject({ first: FIRST_PUZZLE_DAY, count: 2 });
  });

  it("publishes only puzzles that pass validation, never repeating an answer, a letter set or a Target deal", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    await runHourlyCronUntilWindowIsFull(`${addDays(FIRST_PUZZLE_DAY, 7)}T13:00:00Z`);

    const wordGuess = await publishedPuzzles("word-guess");
    const anagram = await publishedPuzzles("anagram");
    const target = await publishedPuzzles("target");

    const makers = createPuzzleMakers(bundledDataFiles);
    expect(await findScheduleProblems(makers, [...wordGuess, ...anagram, ...target])).toEqual([]);
    const answers = wordGuess.map((puzzle) => parseWordGuessPuzzle(puzzle.definition)?.answer);
    const letterSets = anagram.map((puzzle) => parseAnagramPuzzle(puzzle.definition)?.letters.join(""));
    const targetKeys = targetRepeatKeysOf(target);
    expect(new Set(answers).size).toBe(answers.length);
    expect(new Set(letterSets).size).toBe(letterSets.length);
    expect(target.length).toBeGreaterThan(0);
    expect(new Set(targetKeys).size).toBe(targetKeys.length);
  });

  it("picks only answers, letter sets and Target deals that no earlier puzzle has used", async () => {
    const { answers: wordGuessAnswers, pool: anagramPool, targetPool } = await bundledSources();
    const [unusedAnswers, usedAnswers] = [wordGuessAnswers.slice(0, 2), wordGuessAnswers.slice(2)];
    const [unusedLetterSets, usedLetterSets] = [anagramPool.letterSets.slice(0, 2), anagramPool.letterSets.slice(2)];
    const [unusedTargetKeys, usedTargetKeys] = [targetPool.repeatKeys.slice(0, 2), targetPool.repeatKeys.slice(2)];
    await storeEarlierPuzzles("word-guess", usedAnswers);
    await storeEarlierPuzzles("anagram", usedLetterSets);
    await storeEarlierPuzzles("target", usedTargetKeys);

    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const newAnswers = (await publishedPuzzles("word-guess")).flatMap((puzzle) =>
      puzzle.number > 0 ? [parseWordGuessPuzzle(puzzle.definition)?.answer] : [],
    );
    const newLetterSets = (await publishedPuzzles("anagram")).flatMap((puzzle) =>
      puzzle.number > 0 ? [parseAnagramPuzzle(puzzle.definition)?.letters.join("")] : [],
    );
    expect(newAnswers.toSorted()).toEqual(unusedAnswers.toSorted());
    expect(newLetterSets.toSorted()).toEqual(unusedLetterSets.toSorted());
    const newTargetKeys = targetRepeatKeysOf((await publishedPuzzles("target")).filter((puzzle) => puzzle.number > 0));
    expect(newTargetKeys.toSorted()).toEqual(unusedTargetKeys.toSorted());
  });

  it("tops up only the missing days on later runs, one new day per game once the window is full", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    const before = await publishedPuzzles("anagram");

    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T23:00:00Z`);
    expect(await publishedPuzzles("anagram")).toEqual(before);

    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, 1)}T00:00:00Z`);
    const nextDay = await publishedPuzzles("anagram");
    expect(datesOf(nextDay)).toMatchObject({ last: addDays(FIRST_PUZZLE_DAY, 15), count: before.length + 1 });
    expect(nextDay.slice(0, before.length)).toEqual(before);
  });

  it("catches up on several missing days over the next few runs", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    const weekLater = addDays(FIRST_PUZZLE_DAY, 7);

    await runHourlyCronAt(`${weekLater}T00:00:00Z`);
    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ last: addDays(FIRST_PUZZLE_DAY, 16) });

    await runHourlyCronUntilWindowIsFull(`${weekLater}T01:00:00Z`);
    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ last: addDays(weekLater, 14), count: 22 });
  });

  it("publishes nothing dated before a game's first puzzle day", async () => {
    await runHourlyCronUntilWindowIsFull(`${addDays(FIRST_PUZZLE_DAY, -8)}T12:00:00Z`);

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

  it("fails when a game's puzzles can't be published, publishing none of that game's and all of the others'", async () => {
    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    // Another puzzle already holds Guesswork #3, so the catalog refuses the next batch, which includes it.
    await env.DB.prepare(
      `INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at, repeat_key)
       VALUES ('01JZZZZZZZZZZZZZZZZZZZZZZZ', 'word-guess', '2099-01-01', 3, '{"answer":"zzzzz"}', 'test', '', 'zzzzz')`,
    ).run();

    await expect(runHourlyCronAt(`${FIRST_PUZZLE_DAY}T01:00:00Z`)).rejects.toThrow(
      "Published 4 puzzles, skipped 2, 0 games failed",
    );

    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ count: 3, last: "2099-01-01" });
    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 4 });
  });

  it("fails when a game's generation throws, still publishing the other games", async () => {
    // Every Guesswork answer is already used, so the Guesswork generator has nothing left to pick.
    const { answers: wordGuessAnswers } = await bundledSources();
    await storeEarlierPuzzles("word-guess", wordGuessAnswers);

    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const run = runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const failure = await run.then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(AggregateError);
    expect(failure).toMatchObject({
      message: "Published 4 puzzles, skipped 0, 1 games failed",
      errors: [{ message: "Publishing word-guess failed", cause: { message: "Every Guesswork answer has been used" } }],
    });
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ cause: expect.objectContaining({ message: "Every Guesswork answer has been used" }) }),
    );
    logError.mockRestore();
    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 2 });
    expect(datesOf(await publishedPuzzles("target"))).toMatchObject({ count: 2 });
  });
});

describe("publishing a date range", () => {
  const range = { from: FIRST_PUZZLE_DAY, to: addDays(FIRST_PUZZLE_DAY, 4) };

  it("reports an outcome for every date it tried, and nothing when no date is missing", async () => {
    const { publishing } = createServices(env);
    const seeder = await createPuzzleSeeder("test-seed-secret");

    const first = await publishing.publishMissing(range, seeder, 5);
    const second = await publishing.publishMissing(range, seeder, 5);

    expect(first.errors).toEqual([]);
    // Guesswork and Wordsmith on all 5 days, Target from its first day, the last of them.
    expect(first.outcomes).toHaveLength(11);
    expect(first.outcomes.every((outcome) => outcome.status === "published")).toBe(true);
    expect(second).toEqual({ outcomes: [], errors: [] });
  });

  // A performance guard: on the Workers Free plan a cron run has 10 ms of CPU, and every hourly run but one a day
  // finds nothing missing, so those runs must never load the Guesswork answers or the Wordsmith or Target pools.
  it("doesn't load the answers or either pool when nothing is missing", async () => {
    const seeder = await createPuzzleSeeder("test-seed-secret");
    await createServices(env).publishing.publishMissing(range, seeder, 5);

    const run = createPuzzlePublishing(puzzleCatalog(), createPuzzleMakers(unreadableDataFiles)).publishMissing(
      range,
      seeder,
      5,
    );

    await expect(run).resolves.toEqual({ outcomes: [], errors: [] });
  });
});
