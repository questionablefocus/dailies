import type { GameSlug } from "../../games/catalog";
import type { PuzzleTally } from "./puzzle-tally";

export interface StoredPuzzleTally {
  tally: PuzzleTally;
  /** The tally rules it was rebuilt from every play with, or null if a save started it and it was never rebuilt. */
  tallyVersion: number | null;
  /** Goes up with every change, so a rebuild can tell whether a save changed the tally while it read the plays. */
  revision: number;
}

interface PuzzleStatsRow {
  tally: string;
  tally_version: number | null;
  revision: number;
}

/**
 * Adds a change to a puzzle's tally, key by key, only if the statement before it in the batch (the play write) changed
 * a row. A save on a puzzle without a tally starts one from the change alone, which can't be trusted until it is
 * rebuilt (`tally_version` NULL), and a change made under other tally rules than the stored tally's means it needs
 * rebuilding too.
 */
const ADD_TO_TALLY = `
  INSERT INTO puzzle_stats (puzzle_id, game, tally, tally_version, revision, updated_at)
  SELECT ?1, ?2, ?3, NULL, 1, ?5 WHERE changes() > 0
  ON CONFLICT (puzzle_id) DO UPDATE SET
    tally = (
      SELECT json_group_object(key, total) FROM (
        SELECT key, SUM(value) AS total FROM (
          SELECT key, value FROM json_each(puzzle_stats.tally)
          UNION ALL
          SELECT key, value FROM json_each(excluded.tally)
        )
        GROUP BY key
        HAVING total <> 0
      )
    ),
    tally_version = CASE WHEN puzzle_stats.tally_version = ?4 THEN ?4 END,
    revision = puzzle_stats.revision + 1,
    updated_at = excluded.updated_at`;

/** Stores a tally rebuilt from every play, unless a save changed the stored one since `?6` was read (NULL: none). */
const STORE_REBUILT_TALLY = `
  INSERT INTO puzzle_stats (puzzle_id, game, tally, tally_version, revision, updated_at)
  VALUES (?1, ?2, ?3, ?4, 0, ?5)
  ON CONFLICT (puzzle_id) DO UPDATE SET
    tally = excluded.tally,
    tally_version = excluded.tally_version,
    revision = puzzle_stats.revision + 1,
    updated_at = excluded.updated_at
  WHERE puzzle_stats.revision = ?6`;

/** The Stats context's `puzzle_stats` table: a tally per puzzle of everyone's plays. */
export function createPuzzleStatsRepository(db: D1Database) {
  return {
    async find(puzzleId: string): Promise<StoredPuzzleTally | undefined> {
      const row = await db
        .prepare("SELECT tally, tally_version, revision FROM puzzle_stats WHERE puzzle_id = ?")
        .bind(puzzleId)
        .first<PuzzleStatsRow>();
      return row
        ? { tally: JSON.parse(row.tally), tallyVersion: row.tally_version, revision: row.revision }
        : undefined;
    },

    /** The statement adding `change` to a puzzle's tally, for the batch that writes the play it comes from. */
    addStatement(
      puzzle: { id: string; game: GameSlug },
      change: PuzzleTally,
      tallyVersion: number,
      at: string,
    ): D1PreparedStatement {
      return db.prepare(ADD_TO_TALLY).bind(puzzle.id, puzzle.game, JSON.stringify(change), tallyVersion, at);
    },

    /** Stores a rebuilt tally if the stored one is still at `readRevision` (undefined: there was none). */
    async storeRebuilt(
      puzzle: { id: string; game: GameSlug },
      tally: PuzzleTally,
      tallyVersion: number,
      readRevision: number | undefined,
      at: string,
    ): Promise<void> {
      await db
        .prepare(STORE_REBUILT_TALLY)
        .bind(puzzle.id, puzzle.game, JSON.stringify(tally), tallyVersion, at, readRevision ?? null)
        .run();
    },
  };
}

export type PuzzleStatsRepository = ReturnType<typeof createPuzzleStatsRepository>;
