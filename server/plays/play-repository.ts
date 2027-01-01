import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../shared/calendar-date";

export type PlayStatus = "in_progress" | "finished";

export interface PlayRecord {
  id: string;
  playerId: string;
  puzzleId: string;
  game: GameSlug;
  puzzleDate: CalendarDate;
  status: PlayStatus;
  progress: unknown;
  outcome: unknown;
  onTheDay: boolean;
  startedAt: string;
  updatedAt: string;
  finishedAt: string | null;
  version: number;
}

/** A new play to insert (version defaults to 1 in the database). */
export type NewPlayRecord = Omit<PlayRecord, "version"> & { version?: number };

interface PlayRow {
  id: string;
  player_id: string;
  puzzle_id: string;
  game: GameSlug;
  puzzle_date: string;
  status: PlayStatus;
  progress: string;
  outcome: string;
  on_the_day: number;
  started_at: string;
  updated_at: string;
  finished_at: string | null;
  version: number;
}

/** What choosing between two plays of one puzzle needs: which puzzle, whether it counted on the day, and how recent. */
export type PlayRef = Pick<PlayRecord, "id" | "puzzleId" | "onTheDay" | "updatedAt">;

/** One play handed to another player in exchange for that player's play of the same puzzle. */
export interface PlaySwap {
  /** The play that goes to the adopting player. */
  adopted: string;
  /** The adopting player's play of the same puzzle, which goes the other way. */
  givenBack: string;
}

/** What Stats needs from a play, as stored: its puzzle's date, how far it got, and whether it counted on the day. */
export type StoredPlaySummary = Pick<PlayRecord, "game" | "puzzleDate" | "status" | "outcome" | "onTheDay">;

/** One date on which a player's play of a game counted toward the daily streak. */
export interface StoredStreakDate {
  game: GameSlug;
  puzzleDate: CalendarDate;
}

type PlaySummaryRow = Pick<PlayRow, "game" | "puzzle_date" | "status" | "outcome" | "on_the_day">;

const PLAY_SUMMARY_COLUMNS = "game, puzzle_date, status, outcome, on_the_day";

const PLAY_COLUMNS =
  "id, player_id, puzzle_id, game, puzzle_date, status, progress, outcome, on_the_day, started_at, updated_at, finished_at, version";

export function createPlayRepository(db: D1Database) {
  return {
    async find(playerId: string, puzzleId: string): Promise<PlayRecord | undefined> {
      const row = await db
        .prepare(`SELECT ${PLAY_COLUMNS} FROM plays WHERE player_id = ? AND puzzle_id = ?`)
        .bind(playerId, puzzleId)
        .first<PlayRow>();
      return row ? fromRow(row) : undefined;
    },

    async hasAnyStartedBefore(playerId: string, instant: string): Promise<boolean> {
      const row = await db
        .prepare("SELECT 1 FROM plays WHERE player_id = ? AND started_at < ? LIMIT 1")
        .bind(playerId, instant)
        .first();
      return row !== null;
    },

    async listRefsByPlayer(playerId: string): Promise<PlayRef[]> {
      const { results } = await db
        .prepare("SELECT id, puzzle_id, on_the_day, updated_at FROM plays WHERE player_id = ?")
        .bind(playerId)
        .all<Pick<PlayRow, "id" | "puzzle_id" | "on_the_day" | "updated_at">>();
      return results.map((row) => ({
        id: row.id,
        puzzleId: row.puzzle_id,
        onTheDay: row.on_the_day === 1,
        updatedAt: row.updated_at,
      }));
    },

    /**
     * In one transaction: makes each swap (the two plays of a puzzle change players, through a placeholder player ID
     * so the one-play-per-player-and-puzzle rule always holds), then moves to `intoPlayerId` every play of `fromPlayerId`
     * of a puzzle it hasn't played.
     */
    async adopt(fromPlayerId: string, intoPlayerId: string, swaps: readonly PlaySwap[]): Promise<void> {
      const setPlayer = db.prepare("UPDATE plays SET player_id = ? WHERE id = ?");
      await db.batch([
        ...swaps.flatMap(({ adopted, givenBack }) => [
          setPlayer.bind(`swapping:${adopted}`, adopted),
          setPlayer.bind(fromPlayerId, givenBack),
          setPlayer.bind(intoPlayerId, adopted),
        ]),
        db
          .prepare(
            `UPDATE plays SET player_id = ?2 WHERE player_id = ?1
             AND puzzle_id NOT IN (SELECT puzzle_id FROM plays WHERE player_id = ?2)`,
          )
          .bind(fromPlayerId, intoPlayerId),
      ]);
    },

    async listAllSummariesByPlayer(playerId: string): Promise<StoredPlaySummary[]> {
      const { results } = await db
        .prepare(`SELECT ${PLAY_SUMMARY_COLUMNS} FROM plays WHERE player_id = ? ORDER BY game, puzzle_date`)
        .bind(playerId)
        .all<PlaySummaryRow>();
      return results.map(summaryFromRow);
    },

    async listSummariesByPlayerSince(playerId: string, fromDate: CalendarDate): Promise<StoredPlaySummary[]> {
      const { results } = await db
        .prepare(
          `SELECT ${PLAY_SUMMARY_COLUMNS} FROM plays WHERE player_id = ? AND puzzle_date >= ? ORDER BY game, puzzle_date`,
        )
        .bind(playerId, fromDate)
        .all<PlaySummaryRow>();
      return results.map(summaryFromRow);
    },

    async listSummariesBetween(
      playerId: string,
      game: GameSlug,
      from: CalendarDate,
      to: CalendarDate,
    ): Promise<StoredPlaySummary[]> {
      const { results } = await db
        .prepare(
          `SELECT ${PLAY_SUMMARY_COLUMNS} FROM plays
           WHERE player_id = ? AND game = ? AND puzzle_date BETWEEN ? AND ? ORDER BY puzzle_date`,
        )
        .bind(playerId, game, from, to)
        .all<PlaySummaryRow>();
      return results.map(summaryFromRow);
    },

    /** Read from the covering partial index `plays_on_the_day_by_player_game_date` alone, without touching JSON blobs. */
    async listStreakDatesByPlayer(playerId: string): Promise<StoredStreakDate[]> {
      const { results } = await db
        .prepare("SELECT game, puzzle_date FROM plays WHERE player_id = ? AND on_the_day = 1")
        .bind(playerId)
        .all<{ game: GameSlug; puzzle_date: string }>();
      return results.map((row) => ({ game: row.game, puzzleDate: row.puzzle_date }));
    },

    /** Some players' plays of one puzzle, each with its player, in one query (the IDs bound as one JSON parameter). */
    async listSummariesForPuzzleByPlayers(
      puzzleId: string,
      playerIds: readonly string[],
    ): Promise<{ playerId: string; play: StoredPlaySummary }[]> {
      const { results } = await db
        .prepare(
          `SELECT player_id, ${PLAY_SUMMARY_COLUMNS} FROM plays
           WHERE puzzle_id = ?1 AND player_id IN (SELECT value FROM json_each(?2))`,
        )
        .bind(puzzleId, JSON.stringify(playerIds))
        .all<PlaySummaryRow & { player_id: string }>();
      return results.map((row) => ({ playerId: row.player_id, play: summaryFromRow(row) }));
    },

    async listSummariesByPuzzle(puzzleId: string): Promise<StoredPlaySummary[]> {
      const { results } = await db
        .prepare(`SELECT ${PLAY_SUMMARY_COLUMNS} FROM plays WHERE puzzle_id = ?`)
        .bind(puzzleId)
        .all<PlaySummaryRow>();
      return results.map(summaryFromRow);
    },

    /**
     * Inserts a new play, with `alongside` straight after it, in order, in the same batch. Returns false if the player
     * already has a play for this puzzle.
     */
    insert(play: NewPlayRecord, alongside: readonly D1PreparedStatement[] = []): Promise<boolean> {
      const statement = db
        .prepare(
          `INSERT INTO plays (${PLAY_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
        )
        .bind(
          play.id,
          play.playerId,
          play.puzzleId,
          play.game,
          play.puzzleDate,
          play.status,
          JSON.stringify(play.progress),
          JSON.stringify(play.outcome),
          play.onTheDay ? 1 : 0,
          play.startedAt,
          play.updatedAt,
          play.finishedAt,
          play.version ?? 1,
        );
      return writeChangedRow(statement, alongside);
    },

    /**
     * Updates a play only if it's still the player's and its version is still `expectedVersion`, so concurrent saves
     * (or an account adopting the play meanwhile) can't overwrite each other. `on_the_day` never goes back to 0, even
     * if a save that read the play before it was set lands after. `alongside` goes straight after it, in order, in the
     * same batch.
     */
    update(
      play: PlayRecord,
      expectedVersion: number,
      alongside: readonly D1PreparedStatement[] = [],
    ): Promise<boolean> {
      const statement = db
        .prepare(
          `UPDATE plays SET status = ?, progress = ?, outcome = ?, on_the_day = MAX(on_the_day, ?), updated_at = ?,
           finished_at = ?, version = version + 1
           WHERE id = ? AND player_id = ? AND version = ?`,
        )
        .bind(
          play.status,
          JSON.stringify(play.progress),
          JSON.stringify(play.outcome),
          play.onTheDay ? 1 : 0,
          play.updatedAt,
          play.finishedAt,
          play.id,
          play.playerId,
          expectedVersion,
        );
      return writeChangedRow(statement, alongside);
    },
  };

  /**
   * Runs a play write, and `alongside` in order straight after it, in one batch (a transaction), so they land together
   * or not at all. True when the play write changed a row. Throws when `alongside` broke the chain rule
   * (`StatementsAfterPlayWrite`: every statement must change a row exactly when the play write did). By then the batch
   * has already landed: the throw reports a bug in a statement, it can't undo it. The save answers 500, and the
   * browser's retry finds its progress saved and writes nothing.
   */
  async function writeChangedRow(write: D1PreparedStatement, alongside: readonly D1PreparedStatement[]) {
    const [result, ...after] = await db.batch([write, ...alongside]);
    const wroteThePlay = result !== undefined && result.meta.changes > 0;
    const breaksTheChain = ({ meta }: D1Result) => {
      const changedARow = meta.changes > 0;
      return changedARow !== wroteThePlay;
    };
    if (after.some(breaksTheChain)) {
      const broken = wroteThePlay ? "changed nothing" : "ran without it";
      throw new Error(`A statement after a play write ${broken} (the batch has landed)`);
    }
    return wroteThePlay;
  }
}

function fromRow(row: PlayRow): PlayRecord {
  return {
    id: row.id,
    playerId: row.player_id,
    puzzleId: row.puzzle_id,
    game: row.game,
    puzzleDate: row.puzzle_date,
    status: row.status,
    progress: JSON.parse(row.progress),
    outcome: JSON.parse(row.outcome),
    onTheDay: row.on_the_day === 1,
    startedAt: row.started_at,
    updatedAt: row.updated_at,
    finishedAt: row.finished_at,
    version: row.version,
  };
}

function summaryFromRow(row: PlaySummaryRow): StoredPlaySummary {
  return {
    game: row.game,
    puzzleDate: row.puzzle_date,
    status: row.status,
    outcome: JSON.parse(row.outcome),
    onTheDay: row.on_the_day === 1,
  };
}
