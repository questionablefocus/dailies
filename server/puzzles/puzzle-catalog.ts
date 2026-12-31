import { type GameSlug, games } from "../../games/catalog";
import { gameRules } from "../../games/rules";
import { type CalendarDate, isCalendarDate } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import { puzzleNumber } from "./puzzle-number";
import {
  createPuzzleRepository,
  type PublishedPuzzleSummary,
  type PuzzleRecord,
  type PuzzleToStore,
} from "./puzzle-repository";

export type PublishedPuzzle = PuzzleRecord;
export type { PublishedPuzzleSummary };

export interface PuzzleToPublish {
  game: GameSlug;
  date: CalendarDate;
  definition: unknown;
  generatorVersion: string;
}

export type PublishRejection =
  | "invalid_date"
  | "before_first_puzzle"
  | "invalid_definition"
  | "already_published"
  | "repeats_earlier_puzzle";

export type PublishResult =
  | { published: true; puzzles: PublishedPuzzle[] }
  | { published: false; reason: PublishRejection };

type PreparedPuzzle = { valid: true; puzzle: PuzzleToStore } | { valid: false; reason: PublishRejection };

function parseDefinition<G extends GameSlug>(
  game: G,
  definition: unknown,
): { definition: unknown; repeatKey: string } | undefined {
  const rules = gameRules[game];
  const puzzle = rules.parsePuzzle(definition);
  return puzzle === undefined ? undefined : { definition: puzzle, repeatKey: rules.repeatKeyOf(puzzle) };
}

/** Checks a puzzle against the catalog's rules and gives it its ID, number and repeat key, ready to store. */
function preparePuzzle(request: PuzzleToPublish, now: Date): PreparedPuzzle {
  if (!isCalendarDate(request.date)) return { valid: false, reason: "invalid_date" };
  const number = puzzleNumber(request.game, request.date);
  if (number < 1) return { valid: false, reason: "before_first_puzzle" };
  const parsed = parseDefinition(request.game, request.definition);
  if (parsed === undefined) return { valid: false, reason: "invalid_definition" };
  const { definition, repeatKey } = parsed;
  const puzzle = {
    id: newUlid(now.getTime()),
    game: request.game,
    date: request.date,
    number,
    definition,
    generatorVersion: request.generatorVersion,
    createdAt: now.toISOString(),
    repeatKey,
  };
  return { valid: true, puzzle };
}

/** Which rule a failed insert broke: a date or number already published, or a repeat key already used. */
function uniqueRuleBrokenBy(error: unknown): PublishRejection | undefined {
  if (!(error instanceof Error) || !error.message.includes("UNIQUE constraint failed")) return undefined;
  return error.message.includes("repeat_key") ? "repeats_earlier_puzzle" : "already_published";
}

/** Puzzle Catalog application service: publishes puzzles and looks them up. */
export function createPuzzleCatalog(db: D1Database) {
  const repository = createPuzzleRepository(db);

  return {
    /**
     * Publishes puzzles all or nothing: if any is invalid, any date or number is already published (for example by
     * an overlapping run), or any repeats an earlier puzzle's answer or letter set, none are.
     */
    async publish(requests: readonly PuzzleToPublish[], now: Date = new Date()): Promise<PublishResult> {
      const prepared: PuzzleToStore[] = [];
      for (const request of requests) {
        const result = preparePuzzle(request, now);
        if (!result.valid) return { published: false, reason: result.reason };
        prepared.push(result.puzzle);
      }
      if (prepared.length === 0) return { published: true, puzzles: [] };
      try {
        await repository.insertAll(prepared);
      } catch (error) {
        const brokenRule = uniqueRuleBrokenBy(error);
        if (brokenRule) return { published: false, reason: brokenRule };
        throw error;
      }
      return { published: true, puzzles: prepared };
    },

    find(game: GameSlug, date: CalendarDate): Promise<PublishedPuzzle | undefined> {
      return repository.findByDate(game, date);
    },

    /** The date and number of each puzzle published for this game from `from` to `to` inclusive, oldest first. */
    listPublished(game: GameSlug, from: CalendarDate, to: CalendarDate): Promise<PublishedPuzzleSummary[]> {
      return repository.listSummaries(game, from, to);
    },

    /** Every game's published puzzles from `from` to `to` inclusive, grouped by game, oldest first. */
    async listAllPublished(from: CalendarDate, to: CalendarDate): Promise<Record<GameSlug, PublishedPuzzleSummary[]>> {
      const rows = await repository.listAllSummaries(from, to);
      const bySlug = new Map<GameSlug, PublishedPuzzleSummary[]>();
      for (const { game, date, number } of rows) {
        const list = bySlug.get(game);
        if (list) list.push({ date, number });
        else bySlug.set(game, [{ date, number }]);
      }
      return Object.fromEntries(games.map(({ slug }) => [slug, bySlug.get(slug) ?? []])) as Record<
        GameSlug,
        PublishedPuzzleSummary[]
      >;
    },

    /** The repeat key of every puzzle published for this game so far, so generators can avoid reusing them. */
    listRepeatKeys(game: GameSlug): Promise<string[]> {
      return repository.listRepeatKeys(game);
    },
  };
}

export type PuzzleCatalog = ReturnType<typeof createPuzzleCatalog>;
