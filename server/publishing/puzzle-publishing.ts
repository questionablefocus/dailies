import { type Game, type GameSlug, games } from "../../games/catalog";
import { generateSchedule, type PuzzleMakers } from "../../generator/puzzles";
import type { PuzzleSeeder } from "../../generator/seeded-random";
import type { PuzzleCatalog } from "../puzzles/puzzle-catalog";
import { type CalendarDate, type DateRange, datesBetween } from "../shared/calendar-date";

export type PublishingOutcome =
  | { game: GameSlug; date: CalendarDate; status: "published" }
  | { game: GameSlug; date: CalendarDate; status: "skipped"; reasons: string[] };

export interface PublishingRun {
  /** One per date tried, in the order they were tried. */
  outcomes: PublishingOutcome[];
  /** One per game whose generation threw, each wrapping the original error as its cause. */
  errors: unknown[];
}

interface MissingPuzzle {
  game: GameSlug;
  date: CalendarDate;
}

/** Most behind first: the earliest date, and on the same date, the game listed first in the catalog. */
function mostBehindFirst(first: MissingPuzzle, second: MissingPuzzle): number {
  return first.date.localeCompare(second.date) || catalogIndexOf(first.game) - catalogIndexOf(second.game);
}

function catalogIndexOf(game: GameSlug): number {
  return games.findIndex((listed) => listed.slug === game);
}

/**
 * Puzzle publishing application service: publishes the missing puzzle that's most behind, one per run. A run pays
 * to load only the game it publishes (its pool or word list, and its generator's first calls), which is most of a
 * run's cost. A puzzle is generated and validated against every earlier puzzle of its game before it's published.
 * Safe to run repeatedly.
 */
export function createPuzzlePublishing(puzzles: PuzzleCatalog, makers: PuzzleMakers) {
  async function findMissingDates(game: Game, range: DateRange): Promise<CalendarDate[]> {
    const from = range.from > game.firstPuzzleDate ? range.from : game.firstPuzzleDate;
    const published = new Set((await puzzles.listPublished(game.slug, from, range.to)).map((p) => p.date));
    return datesBetween(from, range.to).filter((date) => !published.has(date));
  }

  /** Every game's missing puzzles in the range, never before a game's first day, most behind first. */
  async function findMissingPuzzles(range: DateRange): Promise<MissingPuzzle[]> {
    const missingByGame = await Promise.all(
      games.map(async (game) => (await findMissingDates(game, range)).map((date) => ({ game: game.slug, date }))),
    );
    return missingByGame.flat().toSorted(mostBehindFirst);
  }

  /**
   * Reads a game's repeat keys the first time the run asks for them, and only for the games it tries: a run with nothing
   * missing reads none. A run stops at the first puzzle it publishes, so they don't go stale within it.
   */
  function repeatKeysReadOncePerGame(): (game: GameSlug) => Promise<ReadonlySet<string>> {
    const usedKeysByGame = new Map<GameSlug, Promise<ReadonlySet<string>>>();
    return (game) => {
      const usedKeys = usedKeysByGame.get(game) ?? puzzles.listRepeatKeys(game).then((keys) => new Set(keys));
      usedKeysByGame.set(game, usedKeys);
      return usedKeys;
    };
  }

  /** Generates, validates and publishes one game's puzzle for one date: published, or skipped with the reasons. */
  async function tryToPublish(
    { game, date }: MissingPuzzle,
    seeder: PuzzleSeeder,
    usedKeys: ReadonlySet<string>,
  ): Promise<PublishingOutcome> {
    const [generated] = await generateSchedule(makers[game], seeder, game, [date], usedKeys);
    if (!generated || generated.status === "invalid") return skipped(game, date, generated?.problems ?? []);
    // If another run published this date, number or repeat key first, the database refuses it, and the next run
    // retries with up-to-date repeat keys.
    const result = await puzzles.publish([generated.puzzle]);
    if (!result.published) return skipped(game, date, [`catalog refused: ${result.reason}`]);
    return { game, date, status: "published" };
  }

  return {
    /**
     * Publishes the earliest missing puzzle of any game from `range.from` to `range.to` (ties go to the game listed
     * first). A date that fails validation, or that the catalog refuses, is skipped for this run and the next most
     * behind is tried, and a game whose generation throws is left until the next run, so one bad date or game never
     * holds up the rest. At most `maxTries` dates are tried, so a run that keeps failing stays cheap.
     */
    async publishEarliestMissing(range: DateRange, seeder: PuzzleSeeder, maxTries: number): Promise<PublishingRun> {
      const run: PublishingRun = { outcomes: [], errors: [] };
      const failedGames = new Set<GameSlug>();
      const usedKeysOf = repeatKeysReadOncePerGame();

      let tries = 0;
      for (const candidate of await findMissingPuzzles(range)) {
        if (tries === maxTries) break;
        if (failedGames.has(candidate.game)) continue;
        tries += 1;
        try {
          // oxlint-disable-next-line no-await-in-loop -- the run stops at the first puzzle it publishes
          const outcome = await tryToPublish(candidate, seeder, await usedKeysOf(candidate.game));
          run.outcomes.push(outcome);
          if (outcome.status === "published") break;
        } catch (cause) {
          run.errors.push(new Error(`Publishing ${candidate.game} failed`, { cause }));
          failedGames.add(candidate.game);
        }
      }
      return run;
    },
  };
}

function skipped(game: GameSlug, date: CalendarDate, reasons: string[]): PublishingOutcome {
  return { game, date, status: "skipped", reasons };
}

export type PuzzlePublishing = ReturnType<typeof createPuzzlePublishing>;
