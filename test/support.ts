import { env, exports } from "cloudflare:workers";
import { vi } from "vitest";

import numberCrossPoolFile from "../data/number-cross/pool.txt?raw";
import { goalWordsOf } from "../games/anagram/goal-words";
import type { AnagramPuzzle } from "../games/anagram/puzzle";
import { centralPuzzleWithBonusWords, puzzleWith } from "../games/anagram/test-puzzles";
import type { GameSlug } from "../games/catalog";
import { numberAt, type NumberCrossPuzzle, sizeOn } from "../games/number-cross/puzzle";
import { difficultyOn, type SudokuPuzzle } from "../games/sudoku/puzzle";
import { sudokuPuzzle } from "../games/sudoku/test-puzzles";
import type { SumStrikePuzzle } from "../games/sum-strike/puzzle";
import { strikePuzzle } from "../games/sum-strike/test-puzzles";
import type { TargetPuzzle } from "../games/target/puzzle";
import type { Step } from "../games/target/steps";
import { puzzle803 } from "../games/target/test-puzzles";
import { readNumberCrossPool } from "../generator/number-cross/pool";
import { TIME_ZONE_COOKIE } from "../server/players/local-date";
import { PLAYER_COOKIE } from "../server/players/player-cookie";
import { createPuzzleCatalog } from "../server/puzzles/puzzle-catalog";
import { addDays, daysBetween, toCalendarDate } from "../server/shared/calendar-date";
import { WORKER_TESTS_ORIGIN } from "./fake-dailies-app";
import { randomClientNetwork } from "./random-client-network";
import { TEST_NOW } from "./test-clock";

/** Guesswork fixture answers, one per day: answers never repeat. None is a guess the tests make to miss. */
const FIXTURE_ANSWERS = [
  "crane",
  "brick",
  "flame",
  "glove",
  "jumpy",
  "knelt",
  "prowl",
  "quart",
  "sword",
  "whisk",
  "dwarf",
  "fjord",
  "nymph",
  "gusty",
  "vodka",
  "zebra",
  "chunk",
  "blimp",
  "frost",
  "wreck",
];

/**
 * Letters that stand in for central's l, n and t in each day's Wordsmith fixture: letter sets never repeat, but every
 * day's puzzle plays like `centralPuzzle` (acre, care and race, a 14-point pangram, a max score of 39).
 */
const FIXTURE_LETTER_SWAPS = [
  "lnt",
  "bdf",
  "ghk",
  "mps",
  "ouy",
  "ilv",
  "bmw",
  "dgp",
  "fhs",
  "kmo",
  "nsu",
  "bpt",
  "dhy",
  "glw",
  "ikm",
  "fot",
  "bnv",
  "hps",
  "dlu",
  "gmt",
];

/** Which fixture a date gets: today's (the tests' fixed today) is the first, and any 20 days in a row differ. */
function fixtureIndexOn(date: string, fixtureCount: number): number {
  const offset = daysBetween(toCalendarDate(TEST_NOW), date);
  return ((offset % fixtureCount) + fixtureCount) % fixtureCount;
}

/** The fixture Guesswork answer on a date: "crane" today. */
export function fixtureAnswerOn(date: string): string {
  return FIXTURE_ANSWERS[fixtureIndexOn(date, FIXTURE_ANSWERS.length)]!;
}

/**
 * The fixture Wordsmith puzzle on a date: `centralPuzzleWithBonusWords` today (bonus words "cantle", "eclat" and
 * "lancer"), the same puzzle with other letters on other days.
 */
export function fixtureAnagramPuzzleOn(date: string): AnagramPuzzle {
  const swap = FIXTURE_LETTER_SWAPS[fixtureIndexOn(date, FIXTURE_LETTER_SWAPS.length)]!;
  const swapLetters = (word: string) => word.replace(/[lnt]/g, (letter) => swap["lnt".indexOf(letter)]!);
  const { letters, words, bonusWords } = centralPuzzleWithBonusWords;
  return puzzleWith(
    [...swapLetters(letters.join(""))].toSorted().join(""),
    words.map(swapLetters).toSorted(),
    bonusWords.map(swapLetters).toSorted(),
  );
}

/** The fixture Wordsmith puzzle's goal words on a date: every word but two of its four-letter words. */
export function fixtureGoalWordsOn(date: string): string[] {
  return [...goalWordsOf(fixtureAnagramPuzzleOn(date))];
}

/**
 * Target fixtures, one per day: `puzzle803` (100 × 8 + 3) today, then the same numbers with another par-3 target, such
 * as 100 × 8 + 5 or 100 × 7 − 2. Each is two steps: a product of 100 and another number, then one more number.
 */
const FIXTURE_TARGET_PUZZLES: TargetPuzzle[] = [
  [1, 4],
  [1, 3],
  [1, 2],
  [1, 5],
  [2, 4],
  [2, 3],
  [2, 1],
  [2, 5],
  [3, 4],
  [3, 2],
  [3, 1],
  [3, 5],
].flatMap(([timesId, addedId]) =>
  (["+", "-"] as const).map((operator) => {
    const solution: Step[] = [
      { left: 0, operator: "*", right: timesId! },
      { left: 6, operator, right: addedId! },
    ];
    const product = 100 * puzzle803.numbers[timesId!]!;
    const added = puzzle803.numbers[addedId!]!;
    const target = operator === "+" ? product + added : product - added;
    return { numbers: puzzle803.numbers, target, par: puzzle803.par, solution };
  }),
);

/** The fixture Target puzzle on a date: `puzzle803` today, another target from the same numbers on other days. */
export function fixtureTargetPuzzleOn(date: string): TargetPuzzle {
  return FIXTURE_TARGET_PUZZLES[fixtureIndexOn(date, FIXTURE_TARGET_PUZZLES.length)]!;
}

/**
 * The fixture Sum Strike puzzle on a date: `strikePuzzle` today, then the same solution with two kept digits in the last
 * column changed, so every day's grid differs (81 of them) while the cells to strike stay the same.
 */
export function fixtureSumStrikePuzzleOn(date: string): SumStrikePuzzle {
  const shift = fixtureIndexOn(date, 81);
  const grid = strikePuzzle.grid.map((row) => [...row]);
  grid[6]![6] = shifted(grid[6]![6]!, shift % 9);
  grid[5]![6] = shifted(grid[5]![6]!, Math.floor(shift / 9));
  return { grid, solution: strikePuzzle.solution };
}

function shifted(digit: number, by: number): number {
  return ((digit - 1 + by) % 9) + 1;
}

/** Multipliers that relabel the digits 1–9 one to one (the units mod 9), so every day's Sudoku fixture differs. */
const RELABEL_MULTIPLIERS = [1, 2, 4, 5, 7, 8];

/**
 * The fixture Sudoku puzzle on a date: `sudokuPuzzle` today (a Wednesday, so hard), then the same puzzle with its digits
 * relabelled, so every day's givens differ (54 of them) while the cells to fill stay the same. Its difficulty is the
 * date's, as the generator picks it.
 */
export function fixtureSudokuPuzzleOn(date: string): SudokuPuzzle {
  const index = fixtureIndexOn(date, 9 * RELABEL_MULTIPLIERS.length);
  const multiplier = RELABEL_MULTIPLIERS[Math.floor(index / 9)]!;
  const relabel = (digits: string) =>
    digits.replace(/[1-9]/g, (digit) => String((((Number(digit) - 1) * multiplier + index) % 9) + 1));
  return {
    givens: relabel(sudokuPuzzle.givens),
    solution: relabel(sudokuPuzzle.solution),
    difficulty: difficultyOn(date),
  };
}

const numberCrossPool = readNumberCrossPool(numberCrossPoolFile);

/**
 * The fixture Number Cross puzzle on a date: one of the pool's puzzles of the date's size (`sizeOn`), as the generator
 * picks, a different one each day.
 */
export function fixtureNumberCrossPuzzleOn(date: string): NumberCrossPuzzle {
  const repeatKeys = numberCrossPool.repeatKeysOf(sizeOn(date));
  return numberCrossPool.puzzleFor(repeatKeys[fixtureIndexOn(date, repeatKeys.length)]!)!;
}

/** Moves that place the right number in every blank of the date's Number Cross fixture, solving it. */
export function solvingNumberCrossMovesOn(date: string) {
  const puzzle = fixtureNumberCrossPuzzleOn(date);
  return puzzle.blanks.map((cell) => ({ action: "place" as const, cell, number: numberAt(puzzle, cell) }));
}

/** Wrong numbers for the date's Number Cross fixture: blanks with a bank number that isn't theirs, each pair once. */
export function numberCrossMistakesOn(date: string, count: number) {
  const puzzle = fixtureNumberCrossPuzzleOn(date);
  const numbers = [...new Set(puzzle.blanks.map((cell) => numberAt(puzzle, cell)))];
  return puzzle.blanks
    .flatMap((cell) =>
      numbers
        .filter((number) => number !== numberAt(puzzle, cell))
        .map((number) => ({ action: "place" as const, cell, number })),
    )
    .slice(0, count);
}

/** A move that puts a bank number that isn't its own in the first blank of the date's Number Cross fixture: a mistake. */
export function wrongNumberCrossMoveOn(date: string) {
  const [first] = solvingNumberCrossMovesOn(date);
  const wrong = solvingNumberCrossMovesOn(date).find((move) => move.number !== first!.number)!;
  return { ...first!, number: wrong.number };
}

/** Moves that fill every empty cell of the date's Sudoku fixture with its solution, solving it. */
export function solvingSudokuMovesOn(date: string) {
  const { givens, solution } = fixtureSudokuPuzzleOn(date);
  return [...givens].flatMap((given, cell) =>
    given === "0" ? [{ action: "place" as const, cell, digit: Number(solution[cell]) }] : [],
  );
}

/** Each game's fixture puzzle definition on a date. */
const fixtureDefinitions: { [G in GameSlug]: (date: string) => unknown } = {
  "word-guess": (date) => ({ answer: fixtureAnswerOn(date) }),
  anagram: fixtureAnagramPuzzleOn,
  target: fixtureTargetPuzzleOn,
  "sum-strike": fixtureSumStrikePuzzleOn,
  sudoku: fixtureSudokuPuzzleOn,
  "number-cross": fixtureNumberCrossPuzzleOn,
};

export function fixtureDefinitionOn(game: GameSlug, date: string): unknown {
  return fixtureDefinitions[game](date);
}

/** A date relative to the tests' today in UTC, which is "today" for players whose time zone cookie is UTC. */
export function daysFromToday(days: number): string {
  return addDays(toCalendarDate(new Date()), days);
}

/**
 * For a save's `ensurePlayerStored`, called just before it writes: moves the player's plays on, as another save landing
 * first would, so the save loses the race.
 */
export function anotherSaveGetsThereFirst(playerId: string): () => Promise<void> {
  return async () => {
    await env.DB.prepare("UPDATE plays SET version = version + 1 WHERE player_id = ?").bind(playerId).run();
  };
}

export function puzzleCatalog() {
  return createPuzzleCatalog(env.DB);
}

export async function publishFixturePuzzle(game: GameSlug, date: string) {
  const result = await puzzleCatalog().publish([
    { game, date, definition: fixtureDefinitionOn(game, date), generatorVersion: "test" },
  ]);
  if (!result.published) throw new Error(`Could not publish ${game} ${date}: ${result.reason}`);
  const [puzzle] = result.puzzles;
  if (!puzzle) throw new Error(`Publishing ${game} ${date} returned no puzzle`);
  return puzzle;
}

/** The cookies a player's browser sends: their identity, if they have one, and their time zone. */
export function playerCookies({ playerId, timeZone = "UTC" }: { playerId?: string; timeZone?: string } = {}): Record<
  string,
  string
> {
  return { ...(playerId === undefined ? {} : { [PLAYER_COOKIE]: playerId }), [TIME_ZONE_COOKIE]: timeZone };
}

/** A client address no other test in the run has used, so rate limits don't carry over from one test to another. */
export function newClientAddress(): string {
  return `${randomClientNetwork()}::1`;
}

/** How to make a request, with headers given as a plain object so cookies and the client address can be added. */
export type RequestOptions = Omit<RequestInit, "headers"> & { headers?: Record<string, string> };

/** A request from a browser with `cookies`, from its own client address unless `address` is given. */
export function requestAsPlayer(
  path: string,
  cookies: Record<string, string> = playerCookies(),
  init: RequestOptions = {},
  address = newClientAddress(),
) {
  const cookie = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  return exports.default.fetch(`${WORKER_TESTS_ORIGIN}${path}`, {
    ...init,
    headers: { ...init.headers, cookie, "CF-Connecting-IP": address },
  });
}

export function playerIdFrom(response: Response): string | undefined {
  return response.headers.get("set-cookie")?.match(new RegExp(`${PLAYER_COOKIE}=([0-9A-Z]{26})`))?.[1];
}

/** A play of a puzzle, given the puzzle's date: each day has its own fixture answer and letters. */
export type ProgressOn = (date: string) => unknown;

/**
 * A visitor with the identity cookie from their first visit, who plays puzzles through the API from one client address
 * (their own unless `address` is given).
 */
export async function newPlayer({ timeZone = "UTC", address = newClientAddress() } = {}) {
  const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games", playerCookies(), {}, address))!;
  const cookies = playerCookies({ playerId, timeZone });
  const requestAsThisPlayer = (path: string, init: RequestOptions = {}) =>
    requestAsPlayer(path, cookies, init, address);
  const saveProgress = (game: GameSlug, date: string, progress: unknown, localDate = daysFromToday(0)) =>
    requestAsThisPlayer(`/api/v1/games/${game}/puzzles/${date}/play`, {
      method: "PUT",
      body: JSON.stringify({ progress, localDate }),
    });
  const saveProgressOnTheDay = (game: GameSlug, date: string, progress: unknown) =>
    atNoonOn(date, () => saveProgress(game, date, progress, date));
  const playEachOnTheDay = async (game: GameSlug, plays: readonly { date: string; progress: unknown }[]) => {
    for (const { date, progress } of plays) {
      // oxlint-disable-next-line no-await-in-loop -- each save moves the shared clock, so saves can't overlap
      const response = await saveProgressOnTheDay(game, date, progress);
      if (response.status !== 200) throw new Error(`Could not save ${game} ${date}: HTTP ${response.status}`);
    }
  };
  return {
    playerId,
    address,
    cookies,
    request: (path: string, init: RequestOptions = {}) => requestAsThisPlayer(path, init),
    loadPuzzle: (game: GameSlug, date: string) => requestAsThisPlayer(`/api/v1/games/${game}/puzzles/${date}`),
    saveProgress,
    /** Saves progress at noon (UTC) on the puzzle's own date, so it counts as played on the day. */
    saveProgressOnTheDay,
    /** Plays each puzzle on its own date, one after another, so they all count toward the streak. */
    playEachOnTheDay,
    /** Plays the puzzle from each of `daysAgo` on its own day, one after another. */
    playOnTheDay: (game: GameSlug, daysAgo: readonly number[], progress: ProgressOn) =>
      playEachOnTheDay(
        game,
        daysAgo.map((days) => {
          const date = daysFromToday(-days);
          return { date, progress: progress(date) };
        }),
      ),
    /** Plays one puzzle per day on its day, `progresses[0]` the oldest, finishing with today's. */
    playDailyUpToToday: (game: GameSlug, progresses: readonly ProgressOn[]) =>
      playEachOnTheDay(
        game,
        progresses.map((progress, index) => {
          const date = daysFromToday(index - progresses.length + 1);
          return { date, progress: progress(date) };
        }),
      ),
    stats: () => requestAsThisPlayer("/api/v1/me/stats"),
    puzzleStats: (game: GameSlug, date: string) => requestAsThisPlayer(`/api/v1/games/${game}/puzzles/${date}/stats`),
    /** Fetches a page as this player and returns its HTML. */
    page: async (path: string) => (await requestAsThisPlayer(path)).text(),
  };
}

export type Player = Awaited<ReturnType<typeof newPlayer>>;

/** Runs `action` with the clock moved to noon UTC on `date`, then puts the clock back. */
async function atNoonOn<T>(date: string, action: () => Promise<T>): Promise<T> {
  const now = new Date();
  vi.setSystemTime(new Date(`${date}T12:00:00Z`));
  try {
    return await action();
  } finally {
    vi.setSystemTime(now);
  }
}

/** The text a reader sees in some server-rendered HTML: tags dropped, entities decoded, whitespace collapsed. */
export function visibleText(html: string): string {
  return html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** The HTML of the list of puzzles labelled `label` (Recent puzzles on the home page, a month in the archive). */
function puzzleList(html: string, label: string): string {
  const list = html.match(new RegExp(`<ul aria-label="${label}".*?</ul>`, "s"))?.[0];
  if (list === undefined) throw new Error(`No list labelled ${label}`);
  return list;
}

/** A list of puzzles as it looks, leaving out text only screen readers get. */
export function puzzleListText(html: string, label: string): string {
  return visibleText(puzzleList(html, label).replace(/<span class="sr-only">.*?<\/span>/gs, ""));
}

/**
 * Makes requests one after another until one is refused with 429, giving up after `most`. Returns the statuses of the
 * requests let through and the refusal. The limits count requests in windows on the clock, so a burst that starts near
 * the end of a window gets more than the limit through before its first 429, but never twice the limit.
 */
export async function requestUntilRefused(most: number, request: (attempt: number) => Promise<Response>) {
  const letThrough: number[] = [];
  for (let attempt = 1; attempt <= most; attempt++) {
    // oxlint-disable-next-line no-await-in-loop -- the limits are about requests one after another
    const response = await request(attempt);
    if (response.status === 429) return { letThrough, refusal: response };
    letThrough.push(response.status);
  }
  return { letThrough, refusal: undefined };
}
