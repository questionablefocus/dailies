import type { GameSlug } from "../../games/catalog";
import { gameRules, type OutcomeOf } from "../../games/rules";
import { adapterFor, CorruptStoredDataError, type ProgressRejection, type ProgressState } from "../game-adapters";
import type { CalendarDate } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import { createPlayRepository, type PlayRecord, type PlayStatus, type StoredPlaySummary } from "./play-repository";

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

export type SaveResult =
  | { saved: true; play: Play }
  /** The saved play, which the progress didn't extend. */
  | { saved: false; reason: "progress_rewound"; play: Play }
  | { saved: false; reason: Exclude<SaveRejection, "progress_rewound"> };

/** Plays application service: a player's progress and outcome on a puzzle. */
export function createPlays(db: D1Database) {
  const repository = createPlayRepository(db);

  return {
    find(playerId: string, puzzleId: string): Promise<Play | undefined> {
      return repository.find(playerId, puzzleId);
    },

    /** A player's play of one puzzle, with its outcome read by the game's rules and when it last changed. */
    async findSummary<G extends GameSlug>(
      playerId: string,
      puzzle: { id: string; game: G },
    ): Promise<(PlaySummaryOf<G> & Pick<Play, "updatedAt">) | undefined> {
      const stored = await repository.find(playerId, puzzle.id);
      return stored && { ...withOutcomeOf(puzzle.game, stored), updatedAt: stored.updatedAt };
    },

    /** True when the player started playing any puzzle before `instant` (an ISO timestamp). */
    hasPlayedBefore(playerId: string, instant: string): Promise<boolean> {
      return repository.hasAnyStartedBefore(playerId, instant);
    },

    /** Every play of one game by a player, oldest puzzle first. */
    async listByPlayer<G extends GameSlug>(playerId: string, game: G): Promise<PlaySummaryOf<G>[]> {
      const stored = await repository.listSummariesByPlayer(playerId, game);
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
      const written = stored ? await repository.update(play, stored.progress) : await repository.insert(play);
      return written ? { saved: true, play } : { saved: false, reason: "conflict" };
    },
  };
}

/**
 * A stored play summary with its outcome read by its game's rules, and its status from whether those rules call the
 * outcome finished, so every reader gets the rules' answer even for plays saved under older rules.
 */
function withOutcomeOf<G extends GameSlug>(game: G, play: StoredPlaySummary): PlaySummaryOf<G> {
  const rules = gameRules[game];
  const outcome = rules.parseOutcome(play.outcome);
  if (outcome === undefined) throw new CorruptStoredDataError("A saved play's outcome no longer parses");
  const status: PlayStatus = rules.isFinished(outcome) ? "finished" : "in_progress";
  return { game, puzzleDate: play.puzzleDate, status, outcome, onTheDay: play.onTheDay };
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
