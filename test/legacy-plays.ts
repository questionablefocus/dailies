import { env } from "cloudflare:workers";

import { isPangram, totalScore } from "../games/anagram/scoring";
import { parsePuzzle, repeatKeyOf } from "../games/target/puzzle";
import { puzzle803 } from "../games/target/test-puzzles";
import { createPlayRepository, type PlayRecord } from "../server/plays/play-repository";
import { daysFromToday, fixtureAnagramPuzzleOn, puzzleCatalog } from "./support";

/**
 * Legacy stored play seeders for backwards-compatibility tests of row shapes written by earlier production deploys.
 * These bypass HTTP intentionally because current rules no longer produce the old shapes.
 */

/**
 * Target plays as production stored them before banking was removed (2026-12-30): written for `puzzle803` (100 8 7 5 3 2,
 * target 803, par 3), which is today's fixture Target puzzle.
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
 * Stores a pre-banking Target play on today's Target puzzle, refusing if today's puzzle isn't `puzzle803`.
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

/**
 * Stores a play of today's Wordsmith puzzle as production stored it before goal words (2026-12-30): never finished,
 * and an outcome with no goal progress.
 */
export async function storeWordsmithPlayFromBeforeGoalWords(playerId: string, milestone: "every-word" | "wordy") {
  const today = daysFromToday(0);
  const puzzle = await puzzleCatalog().find("anagram", today);
  if (!puzzle) throw new Error("Today's Wordsmith puzzle isn't published");
  const { words } = fixtureAnagramPuzzleOn(today);
  const foundWords = milestone === "every-word" ? words : words.slice(0, 1);
  const inserted = await createPlayRepository(env.DB).insert({
    id: crypto.randomUUID(),
    playerId,
    puzzleId: puzzle.id,
    game: "anagram",
    puzzleDate: today,
    status: "in_progress",
    progress: { foundWords },
    outcome: {
      words: foundWords.length,
      score: totalScore(foundWords),
      milestone,
      pangramsFound: foundWords.filter(isPangram).length,
    },
    onTheDay: false,
    startedAt: `${today}T11:00:00.000Z`,
    updatedAt: `${today}T12:00:00.000Z`,
    finishedAt: null,
  });
  if (!inserted) throw new Error("The Wordsmith play wasn't stored");
}
