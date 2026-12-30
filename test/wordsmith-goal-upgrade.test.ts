import { createExecutionContext, createScheduledController } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import worker from "../workers/app";
import { daysFromToday, fixtureGoalWordsOn, newPlayer, publishFixturePuzzle } from "./support";

/** The puzzle the plays are of. Yesterday's puzzle is still open, and nobody can play it on its day any more. */
const puzzleDate = () => daysFromToday(-1);

async function runHourlyCron() {
  const controller = createScheduledController({ scheduledTime: new Date(), cron: "0 * * * *" });
  await worker.scheduled(controller, env, createExecutionContext());
}

/** Plays yesterday's Wordsmith puzzle, then stores the play as code from before goal words did. */
async function playSavedBeforeGoalWords(foundWords: string[]) {
  const player = await newPlayer();
  const response = await player.saveProgressOnTheDay("anagram", puzzleDate(), { foundWords });
  if (response.status !== 200) throw new Error(`Could not save: HTTP ${response.status}`);
  await env.DB.prepare(
    `UPDATE plays SET outcome = json_remove(outcome, '$.goalWordsFound', '$.done'), status = 'in_progress',
     finished_at = NULL WHERE player_id = ?`,
  )
    .bind(player.playerId)
    .run();
  return player;
}

function doneIn(plays: unknown[]) {
  return plays.filter((play) => (play as { outcome: { done: boolean } }).outcome.done);
}

async function playOf(player: Awaited<ReturnType<typeof newPlayer>>) {
  const body = await (await player.loadPuzzle("anagram", puzzleDate())).json<{ play: unknown }>();
  return body.play;
}

beforeEach(async () => {
  await publishFixturePuzzle("anagram", puzzleDate());
});

describe("upgrading Wordsmith plays saved before goal words", () => {
  it("counts a play holding every goal word as done once the hourly run has worked its outcome out again", async () => {
    const done = await playSavedBeforeGoalWords(fixtureGoalWordsOn(puzzleDate()));
    const notDone = await playSavedBeforeGoalWords(fixtureGoalWordsOn(puzzleDate()).slice(2));
    const statsBefore = await (await done.puzzleStats("anagram", puzzleDate())).json();

    await runHourlyCron();

    expect(statsBefore).toMatchObject({ stats: { players: 2, completions: 0, shareDone: 0 } });
    expect(await playOf(done)).toMatchObject({ status: "finished", outcome: { goalWordsFound: 7, done: true } });
    expect(await playOf(notDone)).toMatchObject({ status: "in_progress", outcome: { goalWordsFound: 5, done: false } });
    // Stats were cached before the run, so ask again once they'll be recounted.
    vi.setSystemTime(Date.now() + 61_000);
    const statsAfter = await (await done.puzzleStats("anagram", puzzleDate())).json();
    expect(statsAfter).toMatchObject({ stats: { players: 2, completions: 1, shareDone: 50 } });
  });

  it("upgrades a few plays per run until none are left", async () => {
    const players = [];
    for (let count = 0; count < 7; count++) {
      // oxlint-disable-next-line no-await-in-loop -- each save moves the shared clock, so saves can't overlap
      players.push(await playSavedBeforeGoalWords(fixtureGoalWordsOn(puzzleDate())));
    }

    await runHourlyCron();
    const afterOneRun = await Promise.all(players.map(playOf));
    await runHourlyCron();
    const afterTwoRuns = await Promise.all(players.map(playOf));

    expect(doneIn(afterOneRun)).toHaveLength(5);
    expect(doneIn(afterTwoRuns)).toHaveLength(7);
  });
});
