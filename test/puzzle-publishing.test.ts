import { createExecutionContext, createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";

import { earliestFirstPuzzleDate, gameBySlug, type GameSlug, games } from "../games/catalog";
import { SIZES } from "../games/number-cross/puzzle";
import { DIFFICULTIES } from "../games/sudoku/puzzle";
import { ANAGRAM_GENERATOR_VERSION } from "../generator/anagram/generate";
import { ANAGRAM_POOL_PATH, readAnagramPool } from "../generator/anagram/pool";
import type { DataFiles } from "../generator/data-files";
import { NUMBER_CROSS_POOL_PATH, readNumberCrossPool } from "../generator/number-cross/pool";
import { createPuzzleMakers, findScheduleProblems, type PuzzleMakers } from "../generator/puzzles";
import { createPuzzleSeeder } from "../generator/seeded-random";
import { readSudokuPool, sudokuPoolPath } from "../generator/sudoku/pool";
import { readSumStrikePool, SUM_STRIKE_POOL_PATH } from "../generator/sum-strike/pool";
import { readTargetPool, TARGET_POOL_PATH } from "../generator/target/pool";
import { WORD_GUESS_ANSWERS_FILE } from "../generator/word-guess/maker";
import { parseWordList } from "../generator/words/word-lists";
import {
  createPuzzlePublishing,
  type PublishingRun,
  type PuzzlePublishing,
} from "../server/publishing/puzzle-publishing";
import { createPublishing } from "../server/publishing/scheduled-publishing";
import { addDays, daysBetween, toCalendarDate } from "../server/shared/calendar-date";
import { MAX_TRIES_PER_RUN, RUNS_TO_FILL_WINDOW } from "../server/shared/publishing-pace";
import { bundledDataFiles } from "../server/word-lists";
import worker from "../workers/app";
import { puzzleCatalog, requestAsPlayer } from "./support";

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

/** The day after the newest game's first day, when every game's publishing window starts on the same date. */
const EVERY_GAME_LIVE_DAY = addDays(
  games
    .map((game) => game.firstPuzzleDate)
    .toSorted()
    .at(-1)!,
  1,
);

/** Runs the Worker's own scheduled export, as the hourly Cron Trigger would at `instant`. */
async function runHourlyCronAt(instant: string, workerEnv: Env = env) {
  const controller = createScheduledController({ scheduledTime: new Date(instant), cron: "0 * * * *" });
  await worker.scheduled(controller, workerEnv, createExecutionContext());
}

/** Runs the Cron Trigger `runs` times at `instant`, one run after another. */
async function runHourlyCronTimes(runs: number, instant: string) {
  for (let run = 0; run < runs; run++) {
    // oxlint-disable-next-line no-await-in-loop -- runs happen one after another, an hour apart
    await runHourlyCronAt(instant);
  }
}

/** Runs the Cron Trigger as many times as it takes to fill an empty publishing window, as a fresh deploy would. */
async function runHourlyCronUntilWindowIsFull(instant: string) {
  await runHourlyCronTimes(RUNS_TO_FILL_WINDOW, instant);
}

/** Every published puzzle's game and date, in the order they were published. */
async function publishedInOrder(): Promise<string[]> {
  const { results } = await env.DB.prepare(`SELECT game, puzzle_date FROM puzzles ORDER BY rowid`).all<{
    game: GameSlug;
    puzzle_date: string;
  }>();
  return results.map((row) => `${row.puzzle_date} ${row.game}`);
}

async function deletePuzzles(where: string, ...values: string[]) {
  await env.DB.prepare(`DELETE FROM puzzles WHERE ${where}`)
    .bind(...values)
    .run();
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
  const sudokuKeys = await Promise.all(
    DIFFICULTIES.map(
      async (difficulty) =>
        readSudokuPool(await bundledDataFiles.read(sudokuPoolPath(difficulty)), difficulty).repeatKeys,
    ),
  );
  return {
    "word-guess": parseWordList(await bundledDataFiles.read(WORD_GUESS_ANSWERS_FILE)),
    anagram: (await readAnagramPool(bundledDataFiles)).letterSets,
    target: readTargetPool(await bundledDataFiles.read(TARGET_POOL_PATH)).repeatKeys,
    "sum-strike": readSumStrikePool(await bundledDataFiles.read(SUM_STRIKE_POOL_PATH)).repeatKeys,
    sudoku: sudokuKeys.flat(),
    "number-cross": readNumberCrossPool(await bundledDataFiles.read(NUMBER_CROSS_POOL_PATH)).repeatKeys,
  };
}

/**
 * The repeat keys a test leaves unused: each pool's first two, or for Sudoku and Number Cross, whose puzzles depend on
 * the weekday, the first two of each difficulty or size.
 */
async function twoUnusedRepeatKeysOfEach(): Promise<{ [G in GameSlug]: readonly string[] }> {
  const repeatKeys = await bundledRepeatKeys();
  const sudokuUnused = await Promise.all(
    DIFFICULTIES.map(async (difficulty) =>
      readSudokuPool(await bundledDataFiles.read(sudokuPoolPath(difficulty)), difficulty).repeatKeys.slice(0, 2),
    ),
  );
  const numberCrossPool = readNumberCrossPool(await bundledDataFiles.read(NUMBER_CROSS_POOL_PATH));
  return {
    "word-guess": repeatKeys["word-guess"].slice(0, 2),
    anagram: repeatKeys.anagram.slice(0, 2),
    target: repeatKeys.target.slice(0, 2),
    "sum-strike": repeatKeys["sum-strike"].slice(0, 2),
    sudoku: sudokuUnused.flat(),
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

/** Each game's puzzle on a date, as `publishedInOrder` lists it, in catalog order. */
function eachGameOn(date: string): string[] {
  return games.map((game) => `${date} ${game.slug}`);
}

/** Every game's maker, with Guesswork's failing validation on the dates `fails` picks. */
/**
 * Every game's maker, with `failingGames` failing on the dates `fails` picks: failing validation, or with `throws`,
 * throwing while generating.
 */
function makersFailingOn(
  failingGames: readonly GameSlug[],
  fails: (date: string) => boolean,
  how: "invalid" | "throws" = "invalid",
): PuzzleMakers {
  const makers = createPuzzleMakers(bundledDataFiles);
  const failing: PuzzleMakers = { ...makers };
  for (const game of failingGames) {
    const maker = makers[game];
    failing[game] = {
      ...maker,
      generate: async (seed, usedKeys, date) => {
        if (how === "throws" && fails(date)) throw new Error(`No ${game} puzzle for ${date}`);
        return maker.generate(seed, usedKeys, date);
      },
      validate: async (definition, usedKeys, date) =>
        fails(date) ? ["a broken puzzle"] : maker.validate(definition, usedKeys, date),
    };
  }
  return failing;
}

function skippedOn(game: GameSlug, date: string) {
  return { game, date, status: "skipped", reasons: ["a broken puzzle"] };
}

function publishedOn(game: GameSlug, date: string) {
  return { game, date, status: "published" };
}

describe("the hourly puzzle publishing run", () => {
  it("publishes one puzzle a run, the earliest missing date of any game, ties going to the game listed first", async () => {
    await runHourlyCronTimes(7, `${FIRST_PUZZLE_DAY}T00:00:00Z`);

    // Guesswork and Wordsmith start on the first day, Target and Sum Strike the day after.
    const day2 = addDays(FIRST_PUZZLE_DAY, 1);
    expect(await publishedInOrder()).toEqual([
      `${FIRST_PUZZLE_DAY} word-guess`,
      `${FIRST_PUZZLE_DAY} anagram`,
      `${day2} word-guess`,
      `${day2} anagram`,
      `${day2} target`,
      `${day2} sum-strike`,
      `${addDays(FIRST_PUZZLE_DAY, 2)} word-guess`,
    ]);
  });

  it("fills every game from its first day through 14 days ahead over a few runs, numbered from #1", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const lastDay = addDays(FIRST_PUZZLE_DAY, 14);
    for (const game of games) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      const puzzles = await publishedPuzzles(game.slug);
      const count = daysBetween(game.firstPuzzleDate, lastDay) + 1;
      expect({ game: game.slug, ...datesOf(puzzles) }).toEqual({
        game: game.slug,
        first: game.firstPuzzleDate,
        last: lastDay,
        count,
      });
      expect(puzzles.map((puzzle) => puzzle.number)).toEqual(Array.from({ length: count }, (_, index) => index + 1));

      // Verify an open published puzzle is served through HTTP as numbered from #1.
      // oxlint-disable-next-line no-await-in-loop -- verify each game's first puzzle via HTTP
      const response = await requestAsPlayer(`/api/v1/games/${game.slug}/puzzles/${game.firstPuzzleDate}`);
      expect(response.status).toBe(200);
      // oxlint-disable-next-line no-await-in-loop
      expect(await response.json()).toMatchObject({
        puzzle: { game: game.slug, date: game.firstPuzzleDate, number: 1 },
      });
    }
  });

  it("still publishes yesterday's puzzle, which is today west of UTC, when the first run is after midnight UTC", async () => {
    await runHourlyCronAt(`${addDays(FIRST_PUZZLE_DAY, 1)}T05:00:00Z`);

    const puzzles = await publishedPuzzles("word-guess");
    expect(puzzles[0]).toMatchObject({ date: FIRST_PUZZLE_DAY, number: 1 });
    expect(datesOf(puzzles)).toMatchObject({ first: FIRST_PUZZLE_DAY, count: 1 });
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

    // Every game's window starts on the same date, so each of these runs publishes a different game.
    await runHourlyCronTimes(games.length, `${EVERY_GAME_LIVE_DAY}T00:00:00Z`);

    for (const game of games) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      const newPuzzles = (await publishedPuzzles(game.slug)).filter((puzzle) => puzzle.number > 0);
      const newKeys = newPuzzles.map((puzzle) => puzzle.repeatKey);
      expect({ game: game.slug, published: newKeys.length }).toEqual({ game: game.slug, published: 1 });
      expect(unusedKeysByGame[game.slug]).toEqual(expect.arrayContaining(newKeys));
    }
  });

  it("publishes each game's new day in turn after midnight once the window is full, changing nothing else", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    const before = await publishedInOrder();

    await runHourlyCronAt(`${FIRST_PUZZLE_DAY}T23:00:00Z`);
    expect(await publishedInOrder()).toEqual(before);

    const nextDay = addDays(FIRST_PUZZLE_DAY, 1);
    await runHourlyCronTimes(games.length + 1, `${nextDay}T00:00:00Z`);
    const newDay = addDays(FIRST_PUZZLE_DAY, 15);
    expect(await publishedInOrder()).toEqual([...before, ...games.map((game) => `${newDay} ${game.slug}`)]);
  });

  it("catches up on several missing days over the next few runs", async () => {
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);
    const weekLater = addDays(FIRST_PUZZLE_DAY, 7);

    await runHourlyCronAt(`${weekLater}T00:00:00Z`);
    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ last: addDays(FIRST_PUZZLE_DAY, 15) });

    await runHourlyCronUntilWindowIsFull(`${weekLater}T01:00:00Z`);
    expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ last: addDays(weekLater, 14), count: 22 });
  });

  it("catches up after a 16-day outage with the dates players are on first: today's and tomorrow's at noon UTC", async () => {
    await runHourlyCronUntilWindowIsFull(`${EVERY_GAME_LIVE_DAY}T00:00:00Z`);
    const before = await publishedInOrder();
    // The last puzzles published are 14 days ahead of the last run, so yesterday's and every day after are missing.
    // At noon UTC yesterday is over everywhere (UTC−12 has reached today), and tomorrow has begun in UTC+14.
    const today = addDays(EVERY_GAME_LIVE_DAY, 16);
    const yesterday = addDays(today, -1);
    const tomorrow = addDays(today, 1);

    await runHourlyCronTimes(3 * games.length + 1, `${today}T12:00:00Z`);

    expect((await publishedInOrder()).slice(before.length)).toEqual([
      ...eachGameOn(today),
      ...eachGameOn(tomorrow),
      ...eachGameOn(yesterday),
      `${addDays(today, 2)} word-guess`,
    ]);
  });

  it("refills deleted days earliest first, starting with today's", async () => {
    await runHourlyCronUntilWindowIsFull(`${EVERY_GAME_LIVE_DAY}T00:00:00Z`);
    const today = addDays(EVERY_GAME_LIVE_DAY, 1);
    await deletePuzzles("game = 'anagram' AND puzzle_date >= ?", today);
    await deletePuzzles("game = 'sudoku' AND puzzle_date >= ?", addDays(today, 3));

    await runHourlyCronTimes(3, `${today}T09:00:00Z`);

    expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ last: addDays(today, 2) });
    expect(datesOf(await publishedPuzzles("sudoku"))).toMatchObject({ last: addDays(today, 2) });
    await runHourlyCronUntilWindowIsFull(`${today}T10:00:00Z`);
    for (const game of ["anagram", "sudoku"] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      expect(datesOf(await publishedPuzzles(game))).toMatchObject({ last: addDays(today, 14) });
    }
  });

  it("publishes a newly launched game's first day in the first run after it's deployed, then its days ahead", async () => {
    // Number Cross is the newest game: as if it had just been deployed, it has no puzzles while the others are full.
    const launchDay = gameBySlug["number-cross"].firstPuzzleDate;
    await runHourlyCronUntilWindowIsFull(`${launchDay}T00:00:00Z`);
    await deletePuzzles("game = 'number-cross'");
    const others = await publishedInOrder();

    await runHourlyCronAt(`${launchDay}T01:00:00Z`);
    expect(datesOf(await publishedPuzzles("number-cross"))).toEqual({ first: launchDay, last: launchDay, count: 1 });

    await runHourlyCronTimes(14, `${launchDay}T02:00:00Z`);
    expect(datesOf(await publishedPuzzles("number-cross"))).toEqual({
      first: launchDay,
      last: addDays(launchDay, 14),
      count: 15,
    });
    expect((await publishedInOrder()).filter((puzzle) => !puzzle.endsWith("number-cross"))).toEqual(others);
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
    expect(await publishedInOrder()).toEqual([]);
  });

  it("fails when the catalog refuses a date, skipping it and publishing another game's puzzle", async () => {
    await runHourlyCronTimes(2, `${FIRST_PUZZLE_DAY}T00:00:00Z`);
    // Another puzzle already holds Guesswork #2, so the catalog refuses the next Guesswork puzzle, which is it.
    await env.DB.prepare(
      `INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at, repeat_key)
       VALUES ('01JZZZZZZZZZZZZZZZZZZZZZZZ', 'word-guess', '2099-01-01', 2, '{"answer":"zzzzz"}', 'test', '', 'zzzzz')`,
    ).run();
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(runHourlyCronAt(`${FIRST_PUZZLE_DAY}T01:00:00Z`)).rejects.toThrow(
        "Published 1 puzzles, skipped 1, 0 failed with errors",
      );

      const day2 = addDays(FIRST_PUZZLE_DAY, 1);
      expect(logError).toHaveBeenCalledWith(
        `Skipped word-guess ${day2}, to be tried again next run: catalog refused: already_published`,
      );
      expect(datesOf(await publishedPuzzles("word-guess"))).toMatchObject({ count: 2, last: "2099-01-01" });
      expect(datesOf(await publishedPuzzles("anagram"))).toMatchObject({ count: 2, last: day2 });
    } finally {
      logError.mockRestore();
    }
  });

  it("fails when a game's generation throws, still publishing the next game", async () => {
    // Every Guesswork answer is already used, so the Guesswork generator has nothing left to pick.
    await storeEarlierPuzzles("word-guess", (await bundledRepeatKeys())["word-guess"]);

    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const run = runHourlyCronAt(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

      const failure = await run.then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(failure).toBeInstanceOf(AggregateError);
      expect(failure).toMatchObject({
        message: "Published 1 puzzles, skipped 0, 1 failed with errors",
        errors: [
          {
            message: `Publishing word-guess ${FIRST_PUZZLE_DAY} failed`,
            cause: { message: "Every Guesswork answer has been used" },
          },
        ],
      });
      expect(logError).toHaveBeenCalledWith(
        expect.objectContaining({
          cause: expect.objectContaining({ message: "Every Guesswork answer has been used" }),
        }),
      );
    } finally {
      logError.mockRestore();
    }
    const datedFromTheFirstDay = (await publishedInOrder()).filter((puzzle) => puzzle >= FIRST_PUZZLE_DAY);
    expect(datedFromTheFirstDay).toEqual([`${FIRST_PUZZLE_DAY} anagram`]);
  });
});

/**
 * The Wordsmith puzzles the bonus-words backfill replaces, once the code that stores them is deployed: every unplayed
 * one dated after tomorrow in UTC, which nobody can have seen (the earliest time zone, UTC+14, is at most a day ahead),
 * whether or not it already has bonus words. The hourly run then republishes those dates.
 */
const UNPLAYED_WORDSMITH_PUZZLES_AFTER_TOMORROW =
  "game = 'anagram' AND puzzle_date > date('now', '+1 day') " +
  "AND NOT EXISTS (SELECT 1 FROM plays WHERE plays.puzzle_id = puzzles.id)";

/** D1's clock, which the queries' date('now') reads, rather than the tests' fake one. */
async function d1Now(): Promise<Date> {
  return new Date((await env.DB.prepare(`SELECT strftime('%Y-%m-%dT%H:%M:%SZ', 'now') AS now`).first<string>("now"))!);
}

/** Runs the backfill's DELETE, returning the dates it deleted, earliest first. */
async function deleteWordsmithPuzzlesToReplace(): Promise<string[]> {
  const { results } = await env.DB.prepare(
    `DELETE FROM puzzles WHERE ${UNPLAYED_WORDSMITH_PUZZLES_AFTER_TOMORROW} RETURNING puzzle_date`,
  ).all<{
    puzzle_date: string;
  }>();
  return results.map((row) => row.puzzle_date).toSorted();
}

/**
 * The window as production will have it some hours after the deploy: every date published before bonus words
 * (`anagram@3`), except the newest, which the first run after the next midnight published with them.
 */
async function publishWindowBeforeBonusWords() {
  const now = await d1Now();
  await runHourlyCronUntilWindowIsFull(now.toISOString());
  const asPublishedNow = await publishedPuzzles("anagram");
  const newest = asPublishedNow.at(-1)!.date;
  await env.DB.prepare(
    `UPDATE puzzles SET definition = json_remove(definition, '$.bonusWords'), generator_version = 'anagram@3'
     WHERE game = 'anagram' AND puzzle_date < ?`,
  )
    .bind(newest)
    .run();
  return {
    now,
    tomorrow: addDays(toCalendarDate(now), 1),
    asPublishedNow,
    before: await publishedPuzzles("anagram"),
  };
}

describe("replacing Wordsmith puzzles published without bonus words", () => {
  it("republishes every date after tomorrow as it was, with bonus words, whether or not it had them", async () => {
    const { now, tomorrow, asPublishedNow, before } = await publishWindowBeforeBonusWords();

    const deleted = await deleteWordsmithPuzzlesToReplace();
    await runHourlyCronUntilWindowIsFull(now.toISOString());

    expect(deleted).toEqual(before.map((puzzle) => puzzle.date).filter((date) => date > tomorrow));
    expect(await publishedPuzzles("anagram")).toEqual(
      before.map((puzzle, index) => (puzzle.date > tomorrow ? asPublishedNow[index] : puzzle)),
    );
  });

  it("keeps a puzzle someone has played as it was, and republishes the others with bonus words", async () => {
    const { now, before } = await publishWindowBeforeBonusWords();
    const played = before.find((puzzle) => puzzle.date === addDays(toCalendarDate(now), 5))!;
    await storePlayOf(played);

    const deleted = await deleteWordsmithPuzzlesToReplace();
    await runHourlyCronUntilWindowIsFull(now.toISOString());

    const after = await publishedPuzzles("anagram");
    expect(deleted).not.toContain(played.date);
    expect(after.map((puzzle) => puzzle.date)).toEqual(before.map((puzzle) => puzzle.date));
    expect(after.find((puzzle) => puzzle.date === played.date)).toEqual(played);
    for (const date of deleted) {
      expect(after.find((puzzle) => puzzle.date === date)?.generatorVersion).toBe(ANAGRAM_GENERATOR_VERSION);
    }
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

describe("publishing the next puzzle in a window", () => {
  // No date is live, so the earliest goes first.
  const window = { from: FIRST_PUZZLE_DAY, to: addDays(FIRST_PUZZLE_DAY, 4), liveDates: [] };
  // Guesswork and Wordsmith on all 5 days, Target and Sum Strike on the 4 from their first day, Sudoku on the 3 from its,
  // and Number Cross on the 2 from its.
  const MISSING = 23;
  const MISSING_EXCEPT_GUESSWORK = MISSING - 5;

  async function publishTimes(publishing: PuzzlePublishing, calls: number): Promise<PublishingRun[]> {
    const seeder = await createPuzzleSeeder("test-seed-secret");
    const runs: PublishingRun[] = [];
    for (let call = 0; call < calls; call++) {
      // oxlint-disable-next-line no-await-in-loop -- each call publishes after the ones before it
      runs.push(await publishing.publishNextPuzzle(window, seeder, MAX_TRIES_PER_RUN));
    }
    return runs;
  }

  it("publishes one puzzle a call, and nothing once no date is missing", async () => {
    const runs = await publishTimes(createPublishing(env), MISSING + 1);

    expect(runs.slice(0, MISSING).map((run) => [run.errors, run.outcomes.map((outcome) => outcome.status)])).toEqual(
      Array.from({ length: MISSING }, () => [[], ["published"]]),
    );
    expect(runs.at(-1)).toEqual({ outcomes: [], errors: [] });
  });

  it("doesn't let a game whose every date fails validation hold up the other games", async () => {
    const publishing = createPuzzlePublishing(
      puzzleCatalog(),
      makersFailingOn(["word-guess"], () => true),
    );

    const runs = await publishTimes(publishing, MISSING_EXCEPT_GUESSWORK + 1);

    for (const run of runs.slice(0, MISSING_EXCEPT_GUESSWORK)) {
      expect(run.errors).toEqual([]);
      expect(run.outcomes).toEqual([
        skippedOn("word-guess", FIRST_PUZZLE_DAY),
        expect.objectContaining({ status: "published" }),
      ]);
    }
    for (const game of games.filter((listed) => listed.slug !== "word-guess")) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      const published = await publishedPuzzles(game.slug);
      expect({ game: game.slug, ...datesOf(published) }).toEqual({
        game: game.slug,
        first: game.firstPuzzleDate,
        last: window.to,
        count: daysBetween(game.firstPuzzleDate, window.to) + 1,
      });
    }
    expect(runs.at(-1)?.outcomes).toEqual(
      [0, 1, 2, 3, 4].map((days) => skippedOn("word-guess", addDays(FIRST_PUZZLE_DAY, days))),
    );
  });

  it("skips a date that fails validation, publishing its game's later dates once the other games are done", async () => {
    const publishing = createPuzzlePublishing(
      puzzleCatalog(),
      makersFailingOn(["word-guess"], (date) => date === FIRST_PUZZLE_DAY),
    );

    const runs = await publishTimes(publishing, MISSING_EXCEPT_GUESSWORK + 1);

    expect(runs[0]).toEqual({
      outcomes: [skippedOn("word-guess", FIRST_PUZZLE_DAY), publishedOn("anagram", FIRST_PUZZLE_DAY)],
      errors: [],
    });
    expect(runs.at(-1)).toEqual({
      outcomes: [skippedOn("word-guess", FIRST_PUZZLE_DAY), publishedOn("word-guess", addDays(FIRST_PUZZLE_DAY, 1))],
      errors: [],
    });
  });

  it("moves a game that throws on one date behind the others, publishing its later dates once they're done", async () => {
    const publishing = createPuzzlePublishing(
      puzzleCatalog(),
      makersFailingOn(["word-guess"], (date) => date === FIRST_PUZZLE_DAY, "throws"),
    );

    const runs = await publishTimes(publishing, MISSING_EXCEPT_GUESSWORK + 1);

    const thrown = { message: `Publishing word-guess ${FIRST_PUZZLE_DAY} failed` };
    expect(runs[0]).toMatchObject({ outcomes: [publishedOn("anagram", FIRST_PUZZLE_DAY)], errors: [thrown] });
    expect(runs.at(-1)).toMatchObject({
      outcomes: [publishedOn("word-guess", addDays(FIRST_PUZZLE_DAY, 1))],
      errors: [thrown],
    });
  });

  it("still publishes the healthy games when three games fail every date", async () => {
    const failingGames = ["word-guess", "anagram", "target"] as const;
    const healthyGames = games.filter((game) => !(failingGames as readonly GameSlug[]).includes(game.slug));
    const missingOfHealthyGames = healthyGames
      .map((game) => daysBetween(game.firstPuzzleDate, window.to) + 1)
      .reduce((sum, missing) => sum + missing);
    const publishing = createPuzzlePublishing(
      puzzleCatalog(),
      makersFailingOn(failingGames, () => true),
    );

    const runs = await publishTimes(publishing, missingOfHealthyGames);

    for (const run of runs) {
      expect(run.outcomes.filter((outcome) => outcome.status === "published")).toHaveLength(1);
    }
    for (const game of healthyGames) {
      // oxlint-disable-next-line no-await-in-loop -- one game at a time keeps the assertion readable
      expect({ game: game.slug, ...datesOf(await publishedPuzzles(game.slug)) }).toMatchObject({
        game: game.slug,
        first: game.firstPuzzleDate,
        last: window.to,
      });
    }
  });

  it("tries at most the given number of dates a call", async () => {
    const everyGame = games.map((game) => game.slug);

    const [run] = await publishTimes(
      createPuzzlePublishing(
        puzzleCatalog(),
        makersFailingOn(everyGame, () => true),
      ),
      1,
    );

    expect(run?.outcomes).toHaveLength(MAX_TRIES_PER_RUN);
    expect(run?.outcomes.every((outcome) => outcome.status === "skipped")).toBe(true);
  });
});

// Performance guard: on the Workers Free plan a cron run has 10 ms of CPU, and most of a run's cost is loading a
// game's data, so a run loads only the data of the game it publishes, and a run with nothing missing loads none.
describe("publishing CPU budget", () => {
  const window = { from: FIRST_PUZZLE_DAY, to: addDays(FIRST_PUZZLE_DAY, 4), liveDates: [] };

  it("loads only the data files of the game it publishes", async () => {
    const seeder = await createPuzzleSeeder("test-seed-secret");
    const read: string[] = [];
    const recordingDataFiles: DataFiles = {
      read: (path) => {
        read.push(path);
        return bundledDataFiles.read(path);
      },
    };
    const publishing = createPuzzlePublishing(puzzleCatalog(), createPuzzleMakers(recordingDataFiles));

    await publishing.publishNextPuzzle(window, seeder, MAX_TRIES_PER_RUN);
    expect(read).toEqual([WORD_GUESS_ANSWERS_FILE]);

    read.length = 0;
    await publishing.publishNextPuzzle(window, seeder, MAX_TRIES_PER_RUN);
    expect(read.length).toBeGreaterThan(0);
    expect(read.every((path) => path.startsWith(ANAGRAM_POOL_PATH))).toBe(true);
  });

  it("doesn't load any data file when nothing is missing", async () => {
    const seeder = await createPuzzleSeeder("test-seed-secret");
    await runHourlyCronUntilWindowIsFull(`${FIRST_PUZZLE_DAY}T00:00:00Z`);

    const run = createPuzzlePublishing(puzzleCatalog(), createPuzzleMakers(unreadableDataFiles)).publishNextPuzzle(
      window,
      seeder,
      MAX_TRIES_PER_RUN,
    );

    await expect(run).resolves.toEqual({ outcomes: [], errors: [] });
  });
});
