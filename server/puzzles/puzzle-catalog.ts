import type { GameSlug } from "../../games/catalog";
import { adapterFor } from "../game-adapters";
import { type CalendarDate, isCalendarDate } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import { puzzleNumber } from "./puzzle-number";
import { createPuzzleRepository, type PuzzleRecord } from "./puzzle-repository";

export type PublishedPuzzle = PuzzleRecord;

export interface PuzzleToPublish {
  game: GameSlug;
  date: CalendarDate;
  definition: unknown;
  generatorVersion: string;
}

export type PublishRejection = "invalid_date" | "before_first_puzzle" | "invalid_definition" | "already_published";

export type PublishResult =
  | { published: true; puzzle: PublishedPuzzle }
  | { published: false; reason: PublishRejection };

/** Puzzle Catalog application service: publishes puzzles and looks them up. */
export function createPuzzleCatalog(db: D1Database) {
  const repository = createPuzzleRepository(db);

  return {
    async publish(request: PuzzleToPublish, now: Date = new Date()): Promise<PublishResult> {
      if (!isCalendarDate(request.date)) return { published: false, reason: "invalid_date" };
      const number = puzzleNumber(request.game, request.date);
      if (number < 1) return { published: false, reason: "before_first_puzzle" };
      const definition = adapterFor(request.game).parseDefinition(request.definition);
      if (definition === undefined) return { published: false, reason: "invalid_definition" };

      const puzzle: PublishedPuzzle = {
        id: newUlid(now.getTime()),
        game: request.game,
        date: request.date,
        number,
        definition,
        generatorVersion: request.generatorVersion,
        createdAt: now.toISOString(),
      };
      const inserted = await repository.insertIfAbsent(puzzle);
      return inserted ? { published: true, puzzle } : { published: false, reason: "already_published" };
    },

    find(game: GameSlug, date: CalendarDate): Promise<PublishedPuzzle | undefined> {
      return repository.findByDate(game, date);
    },

    /** Dates with a published puzzle for this game, from `from` to `to` inclusive, oldest first. */
    listPublishedDates(game: GameSlug, from: CalendarDate, to: CalendarDate): Promise<CalendarDate[]> {
      return repository.listDates(game, from, to);
    },

    /** Every definition published for this game so far, so generators can avoid repeating answers or letter sets. */
    listUsedDefinitions(game: GameSlug): Promise<unknown[]> {
      return repository.listDefinitions(game);
    },
  };
}

export type PuzzleCatalog = ReturnType<typeof createPuzzleCatalog>;
