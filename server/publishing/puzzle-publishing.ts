import { type Game, type GameSlug, games } from "../../games/catalog";
import { generatePuzzle, type PuzzleMakers } from "../../generator/puzzles";
import type { PuzzleSeeder } from "../../generator/seeded-random";
import type { PuzzleCatalog } from "../puzzles/puzzle-catalog";
import { type CalendarDate, type DateRange, datesBetween } from "../shared/calendar-date";
import type { PublishingWindow } from "../shared/publishing-pace";

export type PublishingOutcome =
  | { game: GameSlug; date: CalendarDate; status: "published" }
  | { game: GameSlug; date: CalendarDate; status: "skipped"; reasons: string[] };

export interface PublishingRun {
  /** One per date tried, in the order they were tried. */
  outcomes: PublishingOutcome[];
  /** One per date whose generation threw, each wrapping the original error as its cause. */
  errors: unknown[];
}

interface MissingPuzzle {
  game: GameSlug;
  date: CalendarDate;
}

/**
 * Puzzle publishing application service: publishes one missing puzzle a run, in the order and at the pace that
 * `server/shared/publishing-pace.ts` sets out. A puzzle is generated and validated against every earlier puzzle of its
 * game before it's published. Safe to run repeatedly.
 */
export function createPuzzlePublishing(puzzles: PuzzleCatalog, makers: PuzzleMakers) {
  async function findMissingDates(game: Game, range: DateRange): Promise<CalendarDate[]> {
    const from = range.from > game.firstPuzzleDate ? range.from : game.firstPuzzleDate;
    const published = new Set((await puzzles.listPublished(game.slug, from, range.to)).map((p) => p.date));
    return datesBetween(from, range.to).filter((date) => !published.has(date));
  }

  /**
   * Every game's missing puzzles in the window, never before a game's first day, most needed first (see
   * `publishing-pace.ts`). The games are listed in catalog order and the sort is stable, so on the same date the game
   * listed first goes first.
   */
  async function findMissingPuzzles(window: PublishingWindow): Promise<MissingPuzzle[]> {
    const missingByGame = await Promise.all(
      games.map(async (game) => (await findMissingDates(game, window)).map((date) => ({ game: game.slug, date }))),
    );
    const isLive = (date: CalendarDate) => window.liveDates.includes(date);
    return missingByGame.flat().toSorted((first, second) => {
      if (isLive(first.date) !== isLive(second.date)) return isLive(first.date) ? -1 : 1;
      return first.date.localeCompare(second.date);
    });
  }

  /** Generates, validates and publishes one game's puzzle for one date: published, or skipped with the reasons. */
  async function tryToPublish(
    { game, date }: MissingPuzzle,
    seeder: PuzzleSeeder,
    usedKeys: ReadonlySet<string>,
  ): Promise<PublishingOutcome> {
    const generated = await generatePuzzle(makers[game], seeder, game, date, usedKeys);
    if (generated.status === "invalid") return skipped(game, date, generated.problems);
    // If another run published this date, number or repeat key first, the database refuses it, and the next run
    // retries with up-to-date repeat keys.
    const result = await puzzles.publish([generated.puzzle]);
    if (!result.published) return skipped(game, date, [`catalog refused: ${result.reason}`]);
    return { game, date, status: "published" };
  }

  /**
   * Tries to publish one missing puzzle, recording what happened in the run: its outcome, or the error if generating it
   * threw. True when it was published.
   */
  async function tryToPublishInto(
    run: PublishingRun,
    candidate: MissingPuzzle,
    seeder: PuzzleSeeder,
    usedKeysByGame: Map<GameSlug, ReadonlySet<string>>,
  ): Promise<boolean> {
    try {
      const usedKeys = usedKeysByGame.get(candidate.game) ?? new Set(await puzzles.listRepeatKeys(candidate.game));
      usedKeysByGame.set(candidate.game, usedKeys);
      const outcome = await tryToPublish(candidate, seeder, usedKeys);
      run.outcomes.push(outcome);
      return outcome.status === "published";
    } catch (cause) {
      run.errors.push(new Error(`Publishing ${candidate.game} ${candidate.date} failed`, { cause }));
      return false;
    }
  }

  return {
    /**
     * Publishes the most needed missing puzzle in the window, trying the missing puzzles as a queue: when a date is
     * skipped or throws, its game's other dates move behind every other game's (see `publishing-pace.ts`). At most
     * `maxTries` dates are tried.
     */
    async publishNextPuzzle(window: PublishingWindow, seeder: PuzzleSeeder, maxTries: number): Promise<PublishingRun> {
      const run: PublishingRun = { outcomes: [], errors: [] };
      // Read for the games the run tries and only those, so a run with nothing missing reads none.
      const usedKeysByGame = new Map<GameSlug, ReadonlySet<string>>();
      let queue = await findMissingPuzzles(window);

      for (let tries = 0; tries < maxTries; tries++) {
        const [next, ...rest] = queue;
        if (!next) break;
        // oxlint-disable-next-line no-await-in-loop -- the run stops at the first puzzle it publishes
        if (await tryToPublishInto(run, next, seeder, usedKeysByGame)) break;
        queue = [...rest.filter(({ game }) => game !== next.game), ...rest.filter(({ game }) => game === next.game)];
      }
      return run;
    },
  };
}

function skipped(game: GameSlug, date: CalendarDate, reasons: string[]): PublishingOutcome {
  return { game, date, status: "skipped", reasons };
}

export type PuzzlePublishing = ReturnType<typeof createPuzzlePublishing>;
