import { env } from "cloudflare:workers";

import { parsePuzzle, repeatKeyOf } from "../games/target/puzzle";
import { puzzle803 } from "../games/target/test-puzzles";
import { createPlayRepository, type PlayRecord } from "../server/plays/play-repository";
import { daysFromToday, puzzleCatalog } from "./support";

/**
 * Target plays as production stored them before banking was removed (2026-12-30): the `plays` row's status, progress
 * and outcome, with their keys in the order the old rules wrote them. Each is written for `puzzle803` (100 8 7 5 3 2,
 * target 803, par 3), which is today's fixture Target puzzle, and is only ever stored on it.
 */
export const PLAYS_SAVED_WITH_BANKED_TRIES = {
  /** Banked 100 + 8, then made 803 as 100 × 8 + (5 − 2), with 4 numbers. */
  solvedInTwoTries: {
    status: "finished",
    progress: {
      tries: [
        [{ left: 0, operator: "+", right: 1 }],
        [
          { left: 0, operator: "*", right: 1 },
          { left: 3, operator: "-", right: 5 },
          { left: 6, operator: "+", right: 7 },
        ],
      ],
      revealed: false,
    },
    outcome: { revealed: false, tries: 2, par: 3, solved: true, numbersUsed: 4, closestAway: 0 },
  },
  /** Banked 100 + 8 (695 away), then 100 × 8 + 7 (4 away). */
  bankedTwoTries: {
    status: "in_progress",
    progress: {
      tries: [
        [{ left: 0, operator: "+", right: 1 }],
        [
          { left: 0, operator: "*", right: 1 },
          { left: 6, operator: "+", right: 2 },
        ],
      ],
      revealed: false,
    },
    outcome: { revealed: false, tries: 2, par: 3, solved: false, numbersUsed: null, closestAway: 4 },
  },
} as const satisfies Record<string, Pick<PlayRecord, "status" | "progress" | "outcome">>;

export type PlaySavedWithBankedTries = keyof typeof PLAYS_SAVED_WITH_BANKED_TRIES;

/**
 * Stores one of those plays as a player's play of today's Target puzzle, refusing if today's puzzle isn't the one the
 * play was written for. A solved play counted on the day, as the old rules counted a solve on the puzzle's own date.
 */
export async function storePlaySavedWithBankedTries(playerId: string, play: PlaySavedWithBankedTries) {
  const date = daysFromToday(0);
  const puzzle = await puzzleCatalog().find("target", date);
  const definition = puzzle && parsePuzzle(puzzle.definition);
  if (!puzzle || !definition || repeatKeyOf(definition) !== repeatKeyOf(puzzle803)) {
    throw new Error(
      `Plays saved with banked tries are written for puzzle803, which isn't the Target puzzle on ${date}`,
    );
  }

  const { status, progress, outcome } = PLAYS_SAVED_WITH_BANKED_TRIES[play];
  const solved = status === "finished";
  const inserted = await createPlayRepository(env.DB).insert({
    id: crypto.randomUUID(),
    playerId,
    puzzleId: puzzle.id,
    game: "target",
    puzzleDate: date,
    status,
    progress,
    outcome,
    onTheDay: solved,
    startedAt: `${date}T11:00:00.000Z`,
    updatedAt: `${date}T12:00:00.000Z`,
    finishedAt: solved ? `${date}T12:00:00.000Z` : null,
  });
  if (!inserted) throw new Error(`The player already has a play of the Target puzzle on ${date}`);
}
