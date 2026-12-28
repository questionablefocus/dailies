import { type Game, type GameSlug, games } from "../../games/catalog";
import {
  type GeneratedPuzzle,
  generateSchedule,
  type PuzzleMaker,
  type PuzzleMakers,
  usedRepeatKeys,
  validPuzzlesOf,
} from "../../generator/puzzles";
import type { PuzzleSeeder } from "../../generator/seeded-random";
import type { PuzzleCatalog } from "../puzzles/puzzle-catalog";
import { type CalendarDate, type DateRange, datesBetween } from "../shared/calendar-date";

export interface PublishingLimits {
  /** At most this many puzzles are published per game in one run, earliest dates first. */
  maxPerGame: number;
}

export type PublishingOutcome =
  | { game: GameSlug; date: CalendarDate; status: "published" }
  | { game: GameSlug; date: CalendarDate; status: "skipped"; reasons: string[] };

export interface PublishingRun {
  /** One per date tried, of every game that ran to the end. */
  outcomes: PublishingOutcome[];
  /** One per game that failed, each wrapping the original error as its cause. */
  errors: unknown[];
}

interface GameToTopUp {
  game: Game;
  missingDates: CalendarDate[];
}

/**
 * Puzzle publishing application service: fills in every game's missing puzzles in a date range, a few per run. Each
 * puzzle is generated and validated against every earlier puzzle of its game, then a game's valid puzzles are
 * published together, all or nothing. Every date it tried ends up in the outcomes. Safe to run repeatedly.
 */
export function createPuzzlePublishing(puzzles: PuzzleCatalog, loadMakers: () => Promise<PuzzleMakers>) {
  async function findMissingDates(game: Game, range: DateRange): Promise<CalendarDate[]> {
    const from = range.from > game.firstPuzzleDate ? range.from : game.firstPuzzleDate;
    const published = new Set((await puzzles.listPublished(game.slug, from, range.to)).map((p) => p.date));
    return datesBetween(from, range.to).filter((date) => !published.has(date));
  }

  async function topUpGame(
    { game, missingDates }: GameToTopUp,
    maker: PuzzleMaker,
    seeder: PuzzleSeeder,
  ): Promise<PublishingOutcome[]> {
    const usedKeys = usedRepeatKeys(maker, await puzzles.listDefinitionField(game.slug, maker.repeatKeyField));
    const schedule = await generateSchedule(maker, seeder, game.slug, missingDates, usedKeys);
    // If another run published any of these dates first, the whole batch fails and the next run retries with
    // an up-to-date list of earlier puzzles, so answers and letter sets can't repeat.
    const result = await puzzles.publish(validPuzzlesOf(schedule));
    const refusal = result.published ? undefined : `catalog refused: ${result.reason}`;
    return schedule.map((generated) => outcomeOf(generated, refusal));
  }

  return {
    /**
     * Publishes every game's earliest missing puzzles from `range.from` to `range.to`, up to `limits.maxPerGame`
     * each, never before a game's first day. Games are published independently: one game's error is returned in
     * `errors` while the others still publish.
     */
    async publishMissing(range: DateRange, seeder: PuzzleSeeder, limits: PublishingLimits): Promise<PublishingRun> {
      const gamesToTopUp = await Promise.all(
        games.map(async (game) => ({
          game,
          missingDates: (await findMissingDates(game, range)).slice(0, limits.maxPerGame),
        })),
      );
      const withMissingDates = gamesToTopUp.filter(({ missingDates }) => missingDates.length > 0);
      if (withMissingDates.length === 0) return { outcomes: [], errors: [] };

      // Loading the answers and the Wordsmith pool is a run's costly part, so it only happens when something is due.
      const makers = await loadMakers();
      const results = await Promise.allSettled(
        withMissingDates.map((topUp) =>
          topUpGame(topUp, makers[topUp.game.slug], seeder).catch((cause: unknown) => {
            throw new Error(`Publishing ${topUp.game.slug} failed`, { cause });
          }),
        ),
      );
      return {
        outcomes: results.flatMap((result) => (result.status === "fulfilled" ? result.value : [])),
        errors: results.flatMap((result) => (result.status === "rejected" ? [result.reason] : [])),
      };
    },
  };
}

function outcomeOf(generated: GeneratedPuzzle, refusal: string | undefined): PublishingOutcome {
  if (generated.status === "invalid") return skipped(generated.game, generated.date, generated.problems);
  const { game, date } = generated.puzzle;
  if (refusal) return skipped(game, date, [refusal]);
  return { game, date, status: "published" };
}

function skipped(game: GameSlug, date: CalendarDate, reasons: string[]): PublishingOutcome {
  return { game, date, status: "skipped", reasons };
}

export type PuzzlePublishing = ReturnType<typeof createPuzzlePublishing>;
