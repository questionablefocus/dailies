import { type Game, type GameSlug, games } from "../../games/catalog";
import {
  generateSchedule,
  isRejected,
  isScheduled,
  type PuzzleMaker,
  type PuzzleMakers,
  type RejectedPuzzle,
  type ScheduledPuzzle,
} from "../../generator/puzzles";
import type { PuzzleSeeder } from "../../generator/seeded-random";
import type { PuzzleCatalog } from "../puzzles/puzzle-catalog";
import { type CalendarDate, datesBetween } from "../shared/calendar-date";

export interface DateRange {
  from: CalendarDate;
  to: CalendarDate;
}

export type PublishingOutcome =
  | { game: GameSlug; date: CalendarDate; status: "published" }
  | { game: GameSlug; date: CalendarDate; status: "skipped"; reasons: string[] };

interface GameToTopUp {
  game: Game;
  missingDates: CalendarDate[];
}

/**
 * Puzzle publishing application service: fills in every game's missing puzzles in a date range. Each puzzle is
 * generated and validated against every earlier puzzle of its game, then a game's valid puzzles are published
 * together, all or nothing. Every missing date ends up in the outcomes. Safe to run repeatedly.
 */
export function createPuzzlePublishing(puzzles: PuzzleCatalog, loadMakers: () => PuzzleMakers) {
  async function findMissingDates(game: Game, range: DateRange): Promise<CalendarDate[]> {
    const from = range.from > game.firstPuzzleDate ? range.from : game.firstPuzzleDate;
    const published = new Set(await puzzles.listPublishedDates(game.slug, from, range.to));
    return datesBetween(from, range.to).filter((date) => !published.has(date));
  }

  async function topUpGame(
    { game, missingDates }: GameToTopUp,
    maker: PuzzleMaker,
    seeder: PuzzleSeeder,
  ): Promise<PublishingOutcome[]> {
    const earlierDefinitions = await puzzles.listUsedDefinitions(game.slug);
    const schedule = await generateSchedule(maker, seeder, game.slug, missingDates, earlierDefinitions);
    const valid = schedule.filter(isScheduled);
    // If another run published any of these dates first, the whole batch fails and the next run retries with
    // an up-to-date list of earlier puzzles, so answers and letter sets can't repeat.
    const result = await puzzles.publishAll(valid);
    const refusal = result.published ? undefined : `catalog refused: ${result.reason}`;
    return schedule.map((puzzle) => outcomeOf(puzzle, refusal));
  }

  /** Tops up one game, turning any error into skipped outcomes so the other games still publish. */
  async function topUpGameSafely(topUp: GameToTopUp, maker: PuzzleMaker, seeder: PuzzleSeeder) {
    try {
      return await topUpGame(topUp, maker, seeder);
    } catch (error) {
      const reasons = [`failed: ${String(error)}`];
      return topUp.missingDates.map((date) => skipped(topUp.game.slug, date, reasons));
    }
  }

  return {
    /** Publishes every game's missing puzzles from `range.from` to `range.to`, never before a game's first day. */
    async publishMissing(range: DateRange, seeder: PuzzleSeeder): Promise<PublishingOutcome[]> {
      const gamesToTopUp = await Promise.all(
        games.map(async (game) => ({ game, missingDates: await findMissingDates(game, range) })),
      );
      const withMissingDates = gamesToTopUp.filter(({ missingDates }) => missingDates.length > 0);
      if (withMissingDates.length === 0) return [];

      // Indexing the Wordsmith dictionary is the costly part of a run, so it only happens when something is due.
      const makers = loadMakers();
      const outcomesPerGame = await Promise.all(
        withMissingDates.map((topUp) => topUpGameSafely(topUp, makers[topUp.game.slug], seeder)),
      );
      return outcomesPerGame.flat();
    },
  };
}

function outcomeOf(puzzle: ScheduledPuzzle | RejectedPuzzle, refusal: string | undefined): PublishingOutcome {
  if (isRejected(puzzle)) return skipped(puzzle.game, puzzle.date, puzzle.problems);
  if (refusal) return skipped(puzzle.game, puzzle.date, [refusal]);
  return { game: puzzle.game, date: puzzle.date, status: "published" };
}

function skipped(game: GameSlug, date: CalendarDate, reasons: string[]): PublishingOutcome {
  return { game, date, status: "skipped", reasons };
}

export type PuzzlePublishing = ReturnType<typeof createPuzzlePublishing>;
