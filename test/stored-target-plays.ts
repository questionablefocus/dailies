import { env } from "cloudflare:workers";

/**
 * Target plays as production stored them before banking was removed (2026-12-30), on today's fixture puzzle
 * `puzzle803` (100 8 7 5 3 2, target 803, par 3): the `plays` row's status, progress and outcome columns, written as
 * the old rules wrote them.
 */
export const PLAYS_SAVED_WITH_BANKED_TRIES = {
  /** Banked 100 + 8, then made 803 as 100 × 8 + (5 − 2), with 4 numbers. */
  solvedInTwoTries: {
    status: "finished",
    progress:
      '{"tries":[[{"left":0,"operator":"+","right":1}],[{"left":0,"operator":"*","right":1},{"left":3,"operator":"-","right":5},{"left":6,"operator":"+","right":7}]],"revealed":false}',
    outcome: '{"revealed":false,"tries":2,"par":3,"solved":true,"numbersUsed":4,"closestAway":0}',
  },
  /** Banked 100 + 8 (695 away), then 100 × 8 + 7 (4 away). */
  bankedTwoTries: {
    status: "in_progress",
    progress:
      '{"tries":[[{"left":0,"operator":"+","right":1}],[{"left":0,"operator":"*","right":1},{"left":6,"operator":"+","right":2}]],"revealed":false}',
    outcome: '{"revealed":false,"tries":2,"par":3,"solved":false,"numbersUsed":null,"closestAway":4}',
  },
} as const;

export type PlaySavedWithBankedTries = keyof typeof PLAYS_SAVED_WITH_BANKED_TRIES;

/** Stores one of those plays as a player's play of the Target puzzle on `date`, played on the day. */
export async function storePlaySavedWithBankedTries(playerId: string, date: string, play: PlaySavedWithBankedTries) {
  const { status, progress, outcome } = PLAYS_SAVED_WITH_BANKED_TRIES[play];
  const finishedAt = status === "finished" ? `${date}T12:00:00.000Z` : null;
  await env.DB.prepare(
    `INSERT INTO plays (id, player_id, puzzle_id, game, puzzle_date, status, progress, outcome, on_the_day, started_at,
       updated_at, finished_at)
     SELECT ?, ?, id, 'target', puzzle_date, ?, ?, ?, ?, ?, ?, ? FROM puzzles WHERE game = 'target' AND puzzle_date = ?`,
  )
    .bind(
      crypto.randomUUID(),
      playerId,
      status,
      progress,
      outcome,
      status === "finished" ? 1 : 0,
      `${date}T11:00:00.000Z`,
      `${date}T12:00:00.000Z`,
      finishedAt,
      date,
    )
    .run();
}
