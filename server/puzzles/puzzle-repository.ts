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

/** A puzzle as stored: with its repeat key, which no other puzzle of its game may share. */
export interface PuzzleToStore extends PuzzleRecord {
  repeatKey: string;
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

/** A published puzzle summary tagged with its game, for queries spanning every game. */
export interface PublishedGamePuzzleSummary extends PublishedPuzzleSummary {
  game: GameSlug;
}

export function createPuzzleRepository(db: D1Database) {
  return {
    /** Inserts all the puzzles in one transaction: if any of them conflicts with a published puzzle, none are. */
    async insertAll(puzzles: readonly PuzzleToStore[]): Promise<void> {
      const insert = db.prepare(`INSERT INTO puzzles (${PUZZLE_COLUMNS}, repeat_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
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
            puzzle.repeatKey,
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

    async listSummaries(game: GameSlug, from: CalendarDate, to: CalendarDate): Promise<PublishedPuzzleSummary[]> {
      const { results } = await db
        .prepare(
          "SELECT puzzle_date, number FROM puzzles WHERE game = ? AND puzzle_date BETWEEN ? AND ? ORDER BY puzzle_date",
        )
        .bind(game, from, to)
        .all<{ puzzle_date: string; number: number }>();
      return results.map((row) => ({ date: row.puzzle_date, number: row.number }));
    },

    async listAllSummaries(from: CalendarDate, to: CalendarDate): Promise<PublishedGamePuzzleSummary[]> {
      const { results } = await db
        .prepare("SELECT game, puzzle_date, number FROM puzzles WHERE puzzle_date BETWEEN ? AND ? ORDER BY puzzle_date")
        .bind(from, to)
        .all<{ game: GameSlug; puzzle_date: string; number: number }>();
      return results.map((row) => ({ game: row.game, date: row.puzzle_date, number: row.number }));
    },

    /** Read from the (game, repeat_key) index alone. */
    async listRepeatKeys(game: GameSlug): Promise<string[]> {
      const { results } = await db
        .prepare("SELECT repeat_key FROM puzzles WHERE game = ?")
        .bind(game)
        .all<{ repeat_key: string }>();
      return results.map((row) => row.repeat_key);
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
