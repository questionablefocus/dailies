import type { GameSlug } from "../../games/catalog";
import { adapterFor, type ProgressRejection, type ProgressState } from "../game-adapters";
import type { CalendarDate } from "../shared/calendar-date";
import { newUlid } from "../shared/ulid";
import { createPlayRepository, type PlayRecord, type PlaySummary } from "./play-repository";

export type Play = PlayRecord;
export type { PlaySummary };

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

    /** True when the player started playing any puzzle before `instant` (an ISO timestamp). */
    hasPlayedBefore(playerId: string, instant: string): Promise<boolean> {
      return repository.hasAnyStartedBefore(playerId, instant);
    },

    /** Every play of one game by a player, oldest puzzle first. */
    listByPlayer(playerId: string, game: GameSlug): Promise<PlaySummary[]> {
      return repository.listSummariesByPlayer(playerId, game);
    },

    /** Every player's play of one puzzle. */
    listByPuzzle(puzzleId: string): Promise<PlaySummary[]> {
      return repository.listSummariesByPuzzle(puzzleId);
    },

    /** Saves progress after re-checking it with the game's rules. Progress may only move forward. */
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
      const written = stored ? await repository.update(play, stored.progress) : await repository.insert(play);
      return written ? { saved: true, play } : { saved: false, reason: "conflict" };
    },
  };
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
