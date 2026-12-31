import type { GameSlug } from "../../games/catalog";
import { gameRules, type OutcomeOf } from "../../games/rules";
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

export type Play = PlayRecord;

/** A stored play summary of game `G`, with its outcome and status read by that game's rules. */
export type PlaySummaryOf<G extends GameSlug> = Omit<StoredPlaySummary, "game" | "outcome"> & {
  game: G;
  outcome: OutcomeOf<G>;
};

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

export type SaveRejection = ProgressRejection | "conflict";

/** A save changing a play's outcome, as Plays tells other contexts about it. */
export type PlayOutcomeChange = PlayOutcomeChangeOf<GameSlug>;

/** A save changing the outcome of a play of one of the games in `G`, discriminated by `game`. */
type PlayOutcomeChangeOf<Games extends GameSlug> = {
  [G in Games]: {
    puzzleId: string;
    game: G;
    /** The outcome before the save, or undefined for a new play. */
    before: OutcomeOf<G> | undefined;
    after: OutcomeOf<G>;
    /** When the save happened, as an ISO timestamp. */
    savedAt: string;
  };
}[Games];

/**
 * A statement another context writes in the same D1 batch as a play, straight after the play write, so the two can't
 * drift apart. The play write may change nothing (a concurrent save got there first), so the statement must only take
 * effect when the statement before it changed a row (`WHERE changes() > 0`).
 */
export type StatementAfterPlayWrite = D1PreparedStatement;

/** What another context writes when a save changes a play's outcome, if anything. */
export type WriteOnOutcomeChange = (change: PlayOutcomeChange) => StatementAfterPlayWrite | undefined;

export type SaveResult =
  | { saved: true; play: Play }
  /** The saved play, which the progress didn't extend. */
  | { saved: false; reason: "progress_rewound"; play: Play }
  | { saved: false; reason: Exclude<SaveRejection, "progress_rewound"> };

/**
 * Plays application service: a player's progress and outcome on a puzzle. `writeOnOutcomeChange` lets another context
 * (Stats) write alongside a save that changes a play's outcome without Plays knowing about it.
 */
export function createPlays(db: D1Database, { writeOnOutcomeChange }: { writeOnOutcomeChange: WriteOnOutcomeChange }) {
  const repository = createPlayRepository(db);

  return {
    find(playerId: string, puzzleId: string): Promise<Play | undefined> {
      return repository.find(playerId, puzzleId);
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

    /** Every play of one game by a player, oldest puzzle first. */
    async listByPlayer<G extends GameSlug>(playerId: string, game: G): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesByPlayer(playerId, game);
      return stored.map((play) => withOutcomeOf(game, play));
    },

    /** A player's plays of one game that counted toward the streak on the day, oldest puzzle first. */
    async listOnTheDay<G extends GameSlug>(playerId: string, game: G): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesOnTheDay(playerId, game);
      return stored.map((play) => withOutcomeOf(game, play));
    },

    /** A player's plays of one game's puzzles dated in `dates`, oldest puzzle first. */
    async listBetween<G extends GameSlug>(playerId: string, game: G, dates: DateRange): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesBetween(playerId, game, dates.from, dates.to);
      return stored.map((play) => withOutcomeOf(game, play));
    },

    /** Every player's play of one puzzle. */
    async listByPuzzle<G extends GameSlug>(puzzle: { id: string; game: G }): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesByPuzzle(puzzle.id);
      return stored.map((play) => withOutcomeOf(puzzle.game, play));
    },

    /**
     * Saves progress after re-checking it with the game's rules. Progress may only move forward. Progress that changes
     * nothing (the same save again, from a retry or another tab) is answered as saved without writing.
     */
    async saveProgress(request: ProgressToSave, now: Date = new Date()): Promise<SaveResult> {
      const stored = await repository.find(request.playerId, request.puzzle.id);
      const check = adapterFor(request.puzzle.game).checkProgress(
        request.puzzle.definition,
        request.snapshot,
        stored?.progress,
      );
      if (!check.accepted) {
        if (check.reason !== "progress_rewound") return { saved: false, reason: check.reason };
        if (!stored) throw new Error("Only saved progress can be rewound");
        return { saved: false, reason: check.reason, play: stored };
      }

      const play = advancePlay(stored, request, check.state, now);
      if (stored && changesNothing(stored, play)) return { saved: true, play: stored };
      const change = outcomeChangeOf(play.game, stored, play);
      const alongside = change && writeOnOutcomeChange(change);
      const written = stored
        ? await repository.update(play, stored.progress, alongside)
        : await repository.insert(play, alongside);
      return written ? { saved: true, play } : { saved: false, reason: "conflict" };
    },
  };
}

/** The outcome change a save makes, read by the game's rules, or none when the outcome stays the same. */
function outcomeChangeOf<G extends GameSlug>(
  game: G,
  stored: Play | undefined,
  saved: Play,
): PlayOutcomeChangeOf<G> | undefined {
  if (stored && JSON.stringify(stored.outcome) === JSON.stringify(saved.outcome)) return undefined;
  return {
    puzzleId: saved.puzzleId,
    game,
    before: stored && outcomeOf(game, stored.outcome),
    after: outcomeOf(game, saved.outcome),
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

/** True when `advanced` has the same progress and on-the-day flag as `stored`, so writing it would change nothing. */
function changesNothing(stored: Play, advanced: Play): boolean {
  return advanced.onTheDay === stored.onTheDay && JSON.stringify(advanced.progress) === JSON.stringify(stored.progress);
}

function advancePlay(stored: Play | undefined, request: ProgressToSave, state: ProgressState, now: Date): Play {
  const timestamp = now.toISOString();
  const qualifiesOnTheDay = state.countsTowardStreak && request.localDate === request.puzzle.date;
  return {
    id: stored?.id ?? newUlid(now.getTime()),
    playerId: request.playerId,
    puzzleId: request.puzzle.id,
    game: request.puzzle.game,
    puzzleDate: request.puzzle.date,
    status: state.finished ? "finished" : "in_progress",
    progress: state.progress,
    outcome: state.outcome,
    onTheDay: (stored?.onTheDay ?? false) || qualifiesOnTheDay,
    startedAt: stored?.startedAt ?? timestamp,
    updatedAt: timestamp,
    finishedAt: stored?.finishedAt ?? (state.finished ? timestamp : null),
  };
}

export type Plays = ReturnType<typeof createPlays>;
