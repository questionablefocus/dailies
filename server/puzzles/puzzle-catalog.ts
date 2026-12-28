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

export type PublishAllResult =
  | { published: true; puzzles: PublishedPuzzle[] }
  | { published: false; reason: "already_published" }
  | { published: false; reason: Exclude<PublishRejection, "already_published">; date: CalendarDate };

type PreparedPuzzle =
  | { valid: true; puzzle: PublishedPuzzle }
  | { valid: false; reason: Exclude<PublishRejection, "already_published"> };

/** Checks a puzzle against the catalog's rules and gives it its ID and number, ready to store. */
function preparePuzzle(request: PuzzleToPublish, now: Date): PreparedPuzzle {
  if (!isCalendarDate(request.date)) return { valid: false, reason: "invalid_date" };
  const number = puzzleNumber(request.game, request.date);
  if (number < 1) return { valid: false, reason: "before_first_puzzle" };
  const definition = adapterFor(request.game).parseDefinition(request.definition);
  if (definition === undefined) return { valid: false, reason: "invalid_definition" };
  const puzzle = {
    id: newUlid(now.getTime()),
    game: request.game,
    date: request.date,
    number,
    definition,
    generatorVersion: request.generatorVersion,
    createdAt: now.toISOString(),
  };
  return { valid: true, puzzle };
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("UNIQUE constraint failed");
}

/** Puzzle Catalog application service: publishes puzzles and looks them up. */
export function createPuzzleCatalog(db: D1Database) {
  const repository = createPuzzleRepository(db);

  return {
    async publish(request: PuzzleToPublish, now: Date = new Date()): Promise<PublishResult> {
      const prepared = preparePuzzle(request, now);
      if (!prepared.valid) return { published: false, reason: prepared.reason };
      const inserted = await repository.insertIfAbsent(prepared.puzzle);
      return inserted
        ? { published: true, puzzle: prepared.puzzle }
        : { published: false, reason: "already_published" };
    },

    /**
     * Publishes several puzzles all or nothing. If any is invalid, or any date or number is already published
     * (for example by an overlapping run), none are published.
     */
    async publishAll(requests: readonly PuzzleToPublish[], now: Date = new Date()): Promise<PublishAllResult> {
      const prepared: PublishedPuzzle[] = [];
      for (const request of requests) {
        const result = preparePuzzle(request, now);
        if (!result.valid) return { published: false, reason: result.reason, date: request.date };
        prepared.push(result.puzzle);
      }
      if (prepared.length === 0) return { published: true, puzzles: [] };
      try {
        await repository.insertAll(prepared);
      } catch (error) {
        if (isUniqueConstraintError(error)) return { published: false, reason: "already_published" };
        throw error;
      }
      return { published: true, puzzles: prepared };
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
