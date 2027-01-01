import { type GameSlug, games } from "../../games/catalog";
import { gameRules, type OutcomeOf, type ProgressOf } from "../../games/rules";
import { adapterFor, CorruptStoredDataError, type ProgressRejection, type ProgressState } from "../game-adapters";
import type { CalendarDate, DateRange } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import {
  createPlayRepository,
  type PlayRecord,
  type PlayRef,
  type PlayStatus,
  type PlaySwap,
  type StoredPlaySummary,
} from "./play-repository";

export type { PlayStatus };

export type Play = PlayRecord;

/** A play of game `G`, with its progress, outcome and status normalized by that game's rules. */
export type PlayOf<G extends GameSlug> = Omit<PlayRecord, "game" | "progress" | "outcome"> & {
  game: G;
  progress: ProgressOf<G>;
  outcome: OutcomeOf<G>;
};

/** A stored play summary of game `G`, with its outcome and status read by that game's rules. */
export type PlaySummaryOf<G extends GameSlug> = Omit<StoredPlaySummary, "game" | "outcome"> & {
  game: G;
  outcome: OutcomeOf<G>;
};

/** A player's normalized play summaries grouped by game, oldest puzzle first within each game. */
export type PlaysByGame = { [G in GameSlug]: PlaySummaryOf<G>[] };

/** What a daily streak needs from a play: its puzzle's date and whether it counted on the day. */
export type StreakPlay = Pick<StoredPlaySummary, "puzzleDate" | "onTheDay">;

/** The puzzle being played, as Plays knows it: its ID plus a snapshot of what it needs from the Puzzle Catalog. */
export interface PuzzleBeingPlayed {
  id: string;
  game: GameSlug;
  date: CalendarDate;
  definition: unknown;
}

export interface ProgressToSave {
  playerId: string;
  puzzle: PuzzleBeingPlayed;
  snapshot: unknown;
  /** The player's local date when they made this progress. */
  localDate: CalendarDate;
}

export interface SaveProgressOptions {
  /**
   * Called immediately before writing a new or changed play. Return `false` to abort the write without saving
   * (for example, when a first-save rate limit refuses a new player).
   */
  ensurePlayerStored?: () => Promise<boolean | void>;
  /** Clock read right before the D1 write so `updatedAt` reflects when the write actually lands. */
  clock?: () => Date;
}

export type SaveRejection = ProgressRejection | "conflict";

/** A save about to write a play, as Plays tells other contexts about it. */
export type PlayChange = PlayChangeOf<GameSlug>;

/** A play of game `G` as other contexts see it change: its outcome, and whether it counted on the puzzle's day. */
interface PlayStateOf<G extends GameSlug> {
  outcome: OutcomeOf<G>;
  onTheDay: boolean;
}

/**
 * A save about to write a play of one of the games in `G`, discriminated by `game`: the play before (none for a new
 * play) and after. Either part can change without the other: `onTheDay` turns on when a play that already counts is
 * saved again on the puzzle's own local date.
 */
type PlayChangeOf<Games extends GameSlug> = {
  [G in Games]: {
    playerId: string;
    puzzleId: string;
    game: G;
    puzzleDate: CalendarDate;
    before: PlayStateOf<G> | undefined;
    after: PlayStateOf<G>;
    /** When the save happened, as an ISO timestamp. */
    savedAt: string;
  };
}[Games];

/**
 * Statements other contexts write in the same D1 batch as a play, in order, straight after the play write, so none can
 * drift from it. The play write may change nothing (a concurrent save got there first), so each statement must take
 * effect only when the statement before it changed a row (`WHERE changes() > 0`), and must change a row whenever it
 * does take effect, so the chain holds from the play write down. The play repository checks this on every batch and
 * throws when it breaks. So no statement in the chain may be a plain SELECT (it leaves `changes()` as it was), and an
 * UPSERT's `DO UPDATE` may not have a WHERE (it could change nothing when it runs).
 */
export type StatementsAfterPlayWrite = readonly D1PreparedStatement[];

/**
 * What other contexts write alongside a save: nothing, or statements chained after the play write. It's asked before
 * the write, so it also hears saves that then lose a race and write nothing: it must act only through the statements
 * it returns, which the chain then skips.
 */
export type WriteOnPlayChange = (change: PlayChange) => StatementsAfterPlayWrite;

export type SaveResult =
  | { saved: true; play: Play }
  /** The saved play, which the progress didn't extend. */
  | { saved: false; reason: "progress_rewound"; play: Play }
  | { saved: false; reason: Exclude<SaveRejection, "progress_rewound"> }
  | { saved: false; reason: "aborted" };

/**
 * Plays application service: a player's progress and outcome on a puzzle. `writeOnPlayChange`, Plays' one port for
 * other contexts' writes, lets them (Stats) write alongside every save that writes a play, in the same batch, without
 * Plays knowing about them.
 */
export function createPlays(db: D1Database, { writeOnPlayChange }: { writeOnPlayChange: WriteOnPlayChange }) {
  const repository = createPlayRepository(db);

  return {
    /** A player's play of one puzzle, with its progress, outcome and status normalized by the game's rules. */
    async findForPuzzle<G extends GameSlug>(
      playerId: string,
      puzzle: { id: string; game: G; definition: unknown },
    ): Promise<PlayOf<G> | undefined> {
      const stored = await repository.find(playerId, puzzle.id);
      return stored && normalizePlay(puzzle, stored);
    },

    /** A player's play of one puzzle, with its outcome read by the game's rules. */
    async findSummary<G extends GameSlug>(
      playerId: string,
      puzzle: { id: string; game: G },
    ): Promise<PlaySummaryOf<G> | undefined> {
      const stored = await repository.find(playerId, puzzle.id);
      return stored && withOutcomeOf(puzzle.game, stored);
    },

    /** True when the player started playing any puzzle before `instant` (an ISO timestamp). */
    hasPlayedBefore(playerId: string, instant: string): Promise<boolean> {
      return repository.hasAnyStartedBefore(playerId, instant);
    },

    /**
     * Gives `intoPlayerId` the plays of `fromPlayerId` (an account's player taking over a player it claimed):
     * every play of a puzzle it hasn't played, and, of two plays of one puzzle, the one that counts (see
     * `countsBefore`). The other play stays with `fromPlayerId`: it still counts in everyone's puzzle stats but isn't
     * the account's.
     */
    async adoptPlays(fromPlayerId: string, intoPlayerId: string): Promise<void> {
      const [theirs, ours] = await Promise.all([
        repository.listRefsByPlayer(fromPlayerId),
        repository.listRefsByPlayer(intoPlayerId),
      ]);
      if (theirs.length === 0) return;
      const oursByPuzzle = new Map(ours.map((play) => [play.puzzleId, play]));
      const swaps = theirs.flatMap((theirPlay): PlaySwap[] => {
        const ourPlay = oursByPuzzle.get(theirPlay.puzzleId);
        return ourPlay && countsBefore(theirPlay, ourPlay) ? [{ adopted: theirPlay.id, givenBack: ourPlay.id }] : [];
      });
      await repository.adopt(fromPlayerId, intoPlayerId, swaps);
    },

    /** Every play by a player across all games, grouped by game, oldest puzzle first. */
    async listAllByPlayer(playerId: string): Promise<PlaysByGame> {
      const stored = await repository.listAllSummariesByPlayer(playerId);
      return groupByGame(stored);
    },

    /** A player's plays dated on or after `fromDate` across all games, grouped by game, oldest puzzle first. */
    async listByPlayerSince(playerId: string, fromDate: CalendarDate): Promise<PlaysByGame> {
      const stored = await repository.listSummariesByPlayerSince(playerId, fromDate);
      return groupByGame(stored);
    },

    /** Every on-the-day puzzle date by a player across all games, grouped by game, read from the streak index alone. */
    async listStreakPlays(playerId: string): Promise<Record<GameSlug, StreakPlay[]>> {
      const rows = await repository.listStreakDatesByPlayer(playerId);
      const bySlug = new Map<GameSlug, StreakPlay[]>();
      for (const { game, puzzleDate } of rows) {
        const list = bySlug.get(game);
        const entry: StreakPlay = { puzzleDate, onTheDay: true };
        if (list) list.push(entry);
        else bySlug.set(game, [entry]);
      }
      return Object.fromEntries(games.map(({ slug }) => [slug, bySlug.get(slug) ?? []])) as Record<
        GameSlug,
        StreakPlay[]
      >;
    },

    /** A player's plays of one game's puzzles dated in `dates`, oldest puzzle first. */
    async listBetween<G extends GameSlug>(playerId: string, game: G, dates: DateRange): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesBetween(playerId, game, dates.from, dates.to);
      return stored.map((play) => withOutcomeOf(game, play));
    },

    /** Some players' plays of one puzzle (friends' results), by player ID, in one query. */
    async listForPuzzleByPlayers<G extends GameSlug>(
      puzzle: { id: string; game: G },
      playerIds: readonly string[],
    ): Promise<Map<string, PlaySummaryOf<G>>> {
      const stored = await repository.listSummariesForPuzzleByPlayers(puzzle.id, playerIds);
      return new Map(stored.map(({ playerId, play }) => [playerId, withOutcomeOf(puzzle.game, play)]));
    },

    /** Every player's play of one puzzle. */
    async listByPuzzle<G extends GameSlug>(puzzle: { id: string; game: G }): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesByPuzzle(puzzle.id);
      return stored.map((play) => withOutcomeOf(puzzle.game, play));
    },

    /**
     * Saves progress after re-checking it with the game's rules. Progress may only move forward. Progress that changes
     * nothing (the same save again, from a retry or another tab) is answered as saved without writing or storing the
     * player.
     */
    async saveProgress(
      request: ProgressToSave,
      { ensurePlayerStored, clock = () => new Date() }: SaveProgressOptions = {},
    ): Promise<SaveResult> {
      const stored = await repository.find(request.playerId, request.puzzle.id);
      const check = adapterFor(request.puzzle.game).checkProgress(
        request.puzzle.definition,
        request.snapshot,
        stored?.progress,
      );
      if (!check.accepted) {
        if (check.reason !== "progress_rewound") return { saved: false, reason: check.reason };
        if (!stored) throw new Error("Only saved progress can be rewound");
        return { saved: false, reason: check.reason, play: normalizePlay(request.puzzle, stored) };
      }

      const nextStatus: PlayStatus = check.state.finished ? "finished" : "in_progress";
      const nextOnTheDay =
        (stored?.onTheDay ?? false) || (check.state.countsTowardStreak && request.localDate === request.puzzle.date);
      if (
        stored &&
        changesNothing(stored, {
          status: nextStatus,
          progress: check.state.progress,
          outcome: check.state.outcome,
          onTheDay: nextOnTheDay,
        })
      ) {
        return { saved: true, play: normalizePlay(request.puzzle, stored) };
      }

      if (ensurePlayerStored && (await ensurePlayerStored()) === false) {
        return { saved: false, reason: "aborted" };
      }

      const play = advancePlay(stored, request, check.state, nextStatus, nextOnTheDay, clock());
      const alongside = writeOnPlayChange(playChangeOf(play.game, stored, play));
      const written = stored
        ? await repository.update(play, stored.version, alongside)
        : await repository.insert(play, alongside);
      return written ? { saved: true, play } : { saved: false, reason: "conflict" };
    },
  };
}

/** Normalizes a stored play's progress, outcome and status through its game's rules. */
function normalizePlay<G extends GameSlug>(puzzle: { game: G; definition: unknown }, stored: PlayRecord): PlayOf<G> {
  const rules = gameRules[puzzle.game];
  const parsedPuzzle = rules.parsePuzzle(puzzle.definition);
  if (parsedPuzzle === undefined) throw new CorruptStoredDataError("A published puzzle definition no longer parses");
  const publicPuzzle = rules.publicDefinition(parsedPuzzle);
  const progress = rules.parseStoredProgress(publicPuzzle, stored.progress);
  if (progress === undefined) throw new CorruptStoredDataError("A saved play's progress no longer parses");
  const outcome = rules.outcomeOf(publicPuzzle, progress);
  const status: PlayStatus = rules.isFinished(outcome) ? "finished" : "in_progress";
  return { ...stored, game: puzzle.game, progress, outcome, status };
}

/** What a save about to write `saved` changes, with the outcomes read by the game's rules. */
function playChangeOf<G extends GameSlug>(game: G, stored: Play | undefined, saved: Play): PlayChangeOf<G> {
  return {
    playerId: saved.playerId,
    puzzleId: saved.puzzleId,
    game,
    puzzleDate: saved.puzzleDate,
    before: stored && { outcome: outcomeOf(game, stored.outcome), onTheDay: stored.onTheDay },
    after: { outcome: outcomeOf(game, saved.outcome), onTheDay: saved.onTheDay },
    savedAt: saved.updatedAt,
  };
}

/**
 * Whether `play` is the one an account keeps over `other`, its play of the same puzzle on another device: the one that
 * counts toward the streak (played on the day), otherwise the more recently updated one (PLAN.md decisions log).
 */
function countsBefore(play: PlayRef, other: PlayRef): boolean {
  if (play.onTheDay !== other.onTheDay) return play.onTheDay;
  return play.updatedAt > other.updatedAt;
}

/**
 * A stored play summary with its outcome read by its game's rules, and its status from whether those rules call the
 * outcome finished, so every reader gets the rules' answer even for plays saved under older rules.
 */
function withOutcomeOf<G extends GameSlug>(game: G, play: StoredPlaySummary): PlaySummaryOf<G> {
  const rules = gameRules[game];
  const outcome = outcomeOf(game, play.outcome);
  const status: PlayStatus = rules.isFinished(outcome) ? "finished" : "in_progress";
  return { game, puzzleDate: play.puzzleDate, status, outcome, onTheDay: play.onTheDay };
}

/** A play's outcome as its game's rules read it. */
function outcomeOf<G extends GameSlug>(game: G, outcome: unknown): OutcomeOf<G> {
  const parsed = gameRules[game].parseOutcome(outcome);
  if (parsed === undefined) throw new CorruptStoredDataError("A saved play's outcome no longer parses");
  return parsed;
}

function groupByGame(rows: readonly StoredPlaySummary[]): PlaysByGame {
  const bySlug = new Map<GameSlug, StoredPlaySummary[]>();
  for (const row of rows) {
    const list = bySlug.get(row.game);
    if (list) list.push(row);
    else bySlug.set(row.game, [row]);
  }
  return Object.fromEntries(
    games.map(({ slug }) => [slug, (bySlug.get(slug) ?? []).map((row) => withOutcomeOf(slug, row))]),
  ) as PlaysByGame;
}

/** True when `next` has the same progress, outcome, status and on-the-day flag as `stored`. */
function changesNothing(stored: Play, next: Pick<Play, "status" | "progress" | "outcome" | "onTheDay">): boolean {
  return (
    next.onTheDay === stored.onTheDay &&
    next.status === stored.status &&
    JSON.stringify(next.progress) === JSON.stringify(stored.progress) &&
    JSON.stringify(next.outcome) === JSON.stringify(stored.outcome)
  );
}

function advancePlay(
  stored: Play | undefined,
  request: ProgressToSave,
  state: ProgressState,
  status: PlayStatus,
  onTheDay: boolean,
  now: Date,
): Play {
  const timestamp = now.toISOString();
  return {
    id: stored?.id ?? newUlid(now.getTime()),
    playerId: request.playerId,
    puzzleId: request.puzzle.id,
    game: request.puzzle.game,
    puzzleDate: request.puzzle.date,
    status,
    progress: state.progress,
    outcome: state.outcome,
    onTheDay,
    startedAt: stored?.startedAt ?? timestamp,
    updatedAt: timestamp,
    finishedAt: stored?.finishedAt ?? (state.finished ? timestamp : null),
    version: (stored?.version ?? 0) + 1,
  };
}

export type Plays = ReturnType<typeof createPlays>;
