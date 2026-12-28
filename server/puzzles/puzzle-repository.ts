import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../shared/calendar-date";

export interface PuzzleRecord {
  id: string;
  game: GameSlug;
  date: CalendarDate;
  number: number;
  definition: unknown;
  generatorVersion: string;
  createdAt: string;
}

interface PuzzleRow {
  id: string;
  game: GameSlug;
  puzzle_date: string;
  number: number;
  definition: string;
  generator_version: string;
  created_at: string;
}

const PUZZLE_COLUMNS = "id, game, puzzle_date, number, definition, generator_version, created_at";

/** A published puzzle's place in the calendar, without its definition. */
export interface PublishedPuzzleSummary {
  date: CalendarDate;
  number: number;
}

export function createPuzzleRepository(db: D1Database) {
  return {
    /** Inserts all the puzzles in one transaction: if any of them conflicts with a published puzzle, none are. */
    async insertAll(puzzles: readonly PuzzleRecord[]): Promise<void> {
      const insert = db.prepare(`INSERT INTO puzzles (${PUZZLE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?)`);
      await db.batch(
        puzzles.map((puzzle) =>
          insert.bind(
            puzzle.id,
            puzzle.game,
            puzzle.date,
            puzzle.number,
            JSON.stringify(puzzle.definition),
            puzzle.generatorVersion,
            puzzle.createdAt,
          ),
        ),
      );
    },

    async findByDate(game: GameSlug, date: CalendarDate): Promise<PuzzleRecord | undefined> {
      const row = await db
        .prepare(`SELECT ${PUZZLE_COLUMNS} FROM puzzles WHERE game = ? AND puzzle_date = ?`)
        .bind(game, date)
        .first<PuzzleRow>();
      return row ? fromRow(row) : undefined;
    },

    async listDates(game: GameSlug, from: CalendarDate, to: CalendarDate): Promise<CalendarDate[]> {
      const { results } = await db
        .prepare("SELECT puzzle_date FROM puzzles WHERE game = ? AND puzzle_date BETWEEN ? AND ? ORDER BY puzzle_date")
        .bind(game, from, to)
        .all<{ puzzle_date: string }>();
      return results.map((row) => row.puzzle_date);
    },

    async listSummaries(game: GameSlug, from: CalendarDate, to: CalendarDate): Promise<PublishedPuzzleSummary[]> {
      const { results } = await db
        .prepare(
          "SELECT puzzle_date, number FROM puzzles WHERE game = ? AND puzzle_date BETWEEN ? AND ? ORDER BY puzzle_date",
        )
        .bind(game, from, to)
        .all<{ puzzle_date: string; number: number }>();
      return results.map((row) => ({ date: row.puzzle_date, number: row.number }));
    },

    async listDefinitions(game: GameSlug): Promise<unknown[]> {
      const { results } = await db
        .prepare("SELECT definition FROM puzzles WHERE game = ? ORDER BY puzzle_date")
        .bind(game)
        .all<{ definition: string }>();
      return results.map((row) => JSON.parse(row.definition));
    },
  };
}

function fromRow(row: PuzzleRow): PuzzleRecord {
  return {
    id: row.id,
    game: row.game,
    date: row.puzzle_date,
    number: row.number,
    definition: JSON.parse(row.definition),
    generatorVersion: row.generator_version,
    createdAt: row.created_at,
  };
}
