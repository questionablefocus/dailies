import { createExecutionContext, createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

import { chooseGoalWords, goalWordsOf } from "../games/anagram/goal-words";
import { parsePuzzle as parseAnagramPuzzle } from "../games/anagram/puzzle";
import { earliestFirstPuzzleDate, type GameSlug, games } from "../games/catalog";
import { SIZES } from "../games/number-cross/puzzle";
import { DIFFICULTIES } from "../games/sudoku/puzzle";
import { readAnagramPool } from "../generator/anagram/pool";
import type { DataFiles } from "../generator/data-files";
import { NUMBER_CROSS_POOL_PATH, readNumberCrossPool } from "../generator/number-cross/pool";
import { createPuzzleMakers, findScheduleProblems } from "../generator/puzzles";
import { createPuzzleSeeder } from "../generator/seeded-random";
import { readSudokuPool, SUDOKU_POOL_PATH } from "../generator/sudoku/pool";
import { readSumStrikePool, SUM_STRIKE_POOL_PATH } from "../generator/sum-strike/pool";
import { readTargetPool, TARGET_POOL_PATH } from "../generator/target/pool";
import { WORD_GUESS_ANSWERS_FILE } from "../generator/word-guess/maker";
import { parseWordList } from "../generator/words/word-lists";
import { createPuzzlePublishing } from "../server/publishing/puzzle-publishing";
import { createServices } from "../server/services";
import { addDays, daysBetween, toCalendarDate } from "../server/shared/calendar-date";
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
  repeatKey: string;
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
    `SELECT game, puzzle_date, number, definition, generator_version, repeat_key
     FROM puzzles WHERE game = ? ORDER BY puzzle_date`,
  )
    .bind(game)
    .all<{
      game: GameSlug;
      puzzle_date: string;
      number: number;
      definition: string;
      generator_version: string;
      repeat_key: string;
    }>();
  return results.map((row) => ({
    game: row.game,
    date: row.puzzle_date,
    number: row.number,
    definition: JSON.parse(row.definition),
    generatorVersion: row.generator_version,
    repeatKey: row.repeat_key,
  }));
}

/** Data files that fail the run if any is read. */
const unreadableDataFiles: DataFiles = {
  read: (path) => Promise.reject(new Error(`read ${path}`)),
};

/** Every repeat key each game's maker can pick from: the bundled Guesswork answers and each pool's keys. */
async function bundledRepeatKeys(): Promise<{ [G in GameSlug]: readonly string[] }> {
  return {
    "word-guess": parseWordList(await bundledDataFiles.read(WORD_GUESS_ANSWERS_FILE)),
    anagram: (await readAnagramPool(bundledDataFiles)).letterSets,
    target: readTargetPool(await bundledDataFiles.read(TARGET_POOL_PATH)).repeatKeys,
    "sum-strike": readSumStrikePool(await bundledDataFiles.read(SUM_STRIKE_POOL_PATH)).repeatKeys,
    sudoku: readSudokuPool(await bundledDataFiles.read(SUDOKU_POOL_PATH)).repeatKeys,
    "number-cross": readNumberCrossPool(await bundledDataFiles.read(NUMBER_CROSS_POOL_PATH)).repeatKeys,
  };
}

/**
 * The repeat keys a test leaves unused: each pool's first two, or for Sudoku and Number Cross, whose puzzles depend on
 * the weekday, the first two of each difficulty or size.
 */
async function twoUnusedRepeatKeysOfEach(): Promise<{ [G in GameSlug]: readonly string[] }> {
  const repeatKeys = await bundledRepeatKeys();
  const sudokuPool = readSudokuPool(await bundledDataFiles.read(SUDOKU_POOL_PATH));
  const numberCrossPool = readNumberCrossPool(await bundledDataFiles.read(NUMBER_CROSS_POOL_PATH));
  return {
    "word-guess": repeatKeys["word-guess"].slice(0, 2),
    anagram: repeatKeys.anagram.slice(0, 2),
    target: repeatKeys.target.slice(0, 2),
    "sum-strike": repeatKeys["sum-strike"].slice(0, 2),
    sudoku: DIFFICULTIES.flatMap((difficulty) => sudokuPool.repeatKeysOf(difficulty).slice(0, 2)),
    "number-cross": SIZES.flatMap((size) => numberCrossPool.repeatKeysOf(size).slice(0, 2)),
  };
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

  it("publishes only puzzles that pass validation, never repeating a puzzle of any game", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    await runHourlyCronUntilWindowIsFull(`${addDays(FIRST_PUZZLE_DAY, 7)}T13:00:00Z`);

    const published = await Promise.all(games.map((game) => publishedPuzzles(game.slug)));

    expect(await findScheduleProblems(createPuzzleMakers(bundledDataFiles), published.flat())).toEqual([]);
    for (const puzzles of published) {
      const repeatKeys = puzzles.map((puzzle) => puzzle.repeatKey);
      expect(repeatKeys.length).toBeGreaterThan(0);
      expect(new Set(repeatKeys).size).toBe(repeatKeys.length);
    }
  });

  it("picks only puzzles of each game that no earlier puzzle has used", async () => {
    const unusedKeysByGame = await twoUnusedRepeatKeysOfEach();
    const repeatKeysByGame = await bundledRepeatKeys();
    for (const game of games) {
      const unused = new Set(unusedKeysByGame[game.slug]);
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the stored rows apart
      await storeEarlierPuzzles(
        game.slug,
        repeatKeysByGame[game.slug].filter((key) => !unused.has(key)),
      );
    }

    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    for (const game of games) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      const newPuzzles = (await publishedPuzzles(game.slug)).filter((puzzle) => puzzle.number > 0);
      const newKeys = newPuzzles.map((puzzle) => puzzle.repeatKey);
      expect({ game: game.slug, published: newKeys.length > 0 }).toEqual({ game: game.slug, published: true });
      expect(unusedKeysByGame[game.slug]).toEqual(expect.arrayContaining(newKeys));
    }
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
      "Published 10 puzzles, skipped 2, 0 games failed",
    );

    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ count: 3, last: "2099-01-01" });
    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 4 });
  });

  it("fails when a game's generation throws, still publishing the other games", async () => {
    // Every Guesswork answer is already used, so the Guesswork generator has nothing left to pick.
    await storeEarlierPuzzles("word-guess", (await bundledRepeatKeys())["word-guess"]);

    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const run = runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const failure = await run.then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(AggregateError);
    expect(failure).toMatchObject({
      message: "Published 10 puzzles, skipped 0, 1 games failed",
      errors: [{ message: "Publishing word-guess failed", cause: { message: "Every Guesswork answer has been used" } }],
    });
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({ cause: expect.objectContaining({ message: "Every Guesswork answer has been used" }) }),
    );
    logError.mockRestore();
    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 2 });
    expect(datesOf(await publishedPuzzles("target"))).toMatchObject({ count: 2 });
    expect(datesOf(await publishedPuzzles("sum-strike"))).toMatchObject({ count: 2 });
    expect(datesOf(await publishedPuzzles("sudoku"))).toMatchObject({ count: 2 });
    expect(datesOf(await publishedPuzzles("number-cross"))).toMatchObject({ count: 2 });
  });
});

/**
 * The production steps for replacing Wordsmith puzzles published before goal words were stored (`anagram@2`), once the
 * code that stores them is deployed: list, then delete, the unplayed ones dated after tomorrow in UTC, which nobody
 * can have seen (the earliest time zone, UTC+14, is at most a day ahead). The hourly run then republishes those dates.
 */
const UNPLAYED_WORDSMITH_PUZZLES_WITHOUT_GOAL_WORDS_AFTER_TOMORROW =
  "game = 'anagram' AND json_extract(definition, '$.goalWords') IS NULL AND puzzle_date > date('now', '+1 day') " +
  "AND NOT EXISTS (SELECT 1 FROM plays WHERE plays.puzzle_id = puzzles.id)";
const LIST_WORDSMITH_PUZZLES_TO_REPLACE = `SELECT id, puzzle_date, number, generator_version FROM puzzles WHERE ${UNPLAYED_WORDSMITH_PUZZLES_WITHOUT_GOAL_WORDS_AFTER_TOMORROW} ORDER BY puzzle_date`;
const DELETE_WORDSMITH_PUZZLES_TO_REPLACE = `DELETE FROM puzzles WHERE ${UNPLAYED_WORDSMITH_PUZZLES_WITHOUT_GOAL_WORDS_AFTER_TOMORROW} RETURNING puzzle_date, number`;

describe("replacing Wordsmith puzzles published without goal words", () => {
  it("republishes unplayed dates after tomorrow with stored goal words, keeping the rest as published", async () => {
    // D1's clock, which the queries' date('now') reads, rather than the tests' fake one.
    const now = new Date(
      (await env.DB.prepare(`SELECT strftime('%Y-%m-%dT%H:%M:%SZ', 'now') AS now`).first<string>("now"))!,
    );
    const today = toCalendarDate(now);
    const tomorrow = addDays(today, 1);
    await runHourlyCronUntilWindowIsFull(now.toISOString());
    await env.DB.prepare(
      `UPDATE puzzles SET definition = json_remove(definition, '$.goalWords'), generator_version = 'anagram@2'
       WHERE game = 'anagram'`,
    ).run();
    const before = await publishedPuzzles("anagram");
    const played = before.find((puzzle) => puzzle.date === addDays(today, 5))!;
    await storePlayOf(played);

    const { results: listed } = await env.DB.prepare(LIST_WORDSMITH_PUZZLES_TO_REPLACE).all<{ puzzle_date: string }>();
    const { results: deleted } = await env.DB.prepare(DELETE_WORDSMITH_PUZZLES_TO_REPLACE).all<{
      puzzle_date: string;
    }>();
    await runHourlyCronUntilWindowIsFull(now.toISOString());

    const replacedDates = before.map((puzzle) => puzzle.date).filter((date) => date > tomorrow && date !== played.date);
    expect(listed.map((row) => row.puzzle_date)).toEqual(replacedDates);
    expect(deleted.map((row) => row.puzzle_date).toSorted()).toEqual(replacedDates);
    const after = await publishedPuzzles("anagram");
    expect(after.map((puzzle) => puzzle.date)).toEqual(before.map((puzzle) => puzzle.date));
    for (const puzzle of after) {
      const kept = !replacedDates.includes(puzzle.date);
      expect(puzzle.generatorVersion).toBe(kept ? "anagram@2" : "anagram@3");
      const parsed = parseAnagramPuzzle(puzzle.definition)!;
      const { goalWords: _, ...withoutGoalWords } = parsed;
      expect(goalWordsOf(parsed)).toEqual(kept ? goalWordsOf(withoutGoalWords) : chooseGoalWords(withoutGoalWords));
    }
    expect(after.filter((puzzle) => !replacedDates.includes(puzzle.date))).toEqual(
      before.filter((puzzle) => !replacedDates.includes(puzzle.date)),
    );
  });
});

/** Stores a play of a puzzle, so it counts as played. */
async function storePlayOf(puzzle: PublishedRow) {
  const { results } = await env.DB.prepare(`SELECT id FROM puzzles WHERE game = ? AND puzzle_date = ?`)
    .bind(puzzle.game, puzzle.date)
    .all<{ id: string }>();
  await env.DB.prepare(
    `INSERT INTO plays (id, player_id, puzzle_id, game, puzzle_date, status, progress, outcome, started_at, updated_at)
     VALUES ('play-1', 'player-1', ?, ?, ?, 'in_progress', '{"foundWords":[]}', '{}', '', '')`,
  )
    .bind(results[0]?.id, puzzle.game, puzzle.date)
    .run();
}

describe("publishing a date range", () => {
  const range = { from: FIRST_PUZZLE_DAY, to: addDays(FIRST_PUZZLE_DAY, 4) };

  it("reports an outcome for every date it tried, and nothing when no date is missing", async () => {
    const { publishing } = createServices(env);
    const seeder = await createPuzzleSeeder("test-seed-secret");

    const first = await publishing.publishMissing(range, seeder, 5);
    const second = await publishing.publishMissing(range, seeder, 5);

    expect(first.errors).toEqual([]);
    // Guesswork and Wordsmith on all 5 days, Target and Sum Strike on the 4 from their first day, Sudoku on the 3 from
    // its, and Number Cross on the 2 from its.
    expect(first.outcomes).toHaveLength(23);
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
