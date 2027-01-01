import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { createPlays, type WriteOnPlayChange } from "../server/plays/plays";
import { guessworkPlays } from "./fixture-plays";
import { anotherSaveGetsThereFirst, daysFromToday, publishFixturePuzzle } from "./support";

// The play repository's check on the statements a port returns, through Plays with a port of the test's own, writing
// to a table of the test's own: the chain rule (`StatementsAfterPlayWrite`) for any statements, not only Stats'.

const PLAYER = "player-in-a-race";

/** A statement in the chain that writes `step`, only if the statement before it changed a row. */
const chainedStep = (step: number) =>
  env.DB.prepare("INSERT INTO chain_steps (step) SELECT ? WHERE changes() > 0").bind(step);

async function stepsWritten(): Promise<number[]> {
  const { results } = await env.DB.prepare("SELECT step FROM chain_steps ORDER BY rowid").all<{ step: number }>();
  return results.map((row) => row.step);
}

/** A first save, then a save that another save beats to the play (its version moved just before it writes). */
async function aSaveThatLosesTheRace(statements: WriteOnPlayChange) {
  const today = daysFromToday(0);
  const puzzle = await publishFixturePuzzle("word-guess", today);
  const plays = createPlays(env.DB, { writeOnPlayChange: statements });
  const save = (snapshot: unknown, ensurePlayerStored?: () => Promise<void>) =>
    plays.saveProgress({ playerId: PLAYER, puzzle, snapshot, localDate: today }, { ensurePlayerStored });
  const first = await save(guessworkPlays.oneGuess(today));
  const lost = save(guessworkPlays.threeGuesses(today), anotherSaveGetsThereFirst(PLAYER));
  return { first, lost };
}

describe("the statements a save writes after its play", () => {
  beforeEach(async () => {
    await env.DB.exec("CREATE TABLE IF NOT EXISTS chain_steps (step INTEGER NOT NULL)");
    await env.DB.exec("DELETE FROM chain_steps");
  });

  it("land in order after a save that writes its play, and none after a save that loses a race", async () => {
    const { first, lost } = await aSaveThatLosesTheRace(() => [chainedStep(1), chainedStep(2)]);

    expect(first.saved).toBe(true);
    expect(await lost).toEqual({ saved: false, reason: "conflict" });
    expect(await stepsWritten()).toEqual([1, 2]);
  });

  it("make the save fail loudly when one runs without the play write, the batch having landed", async () => {
    const unchained = env.DB.prepare("INSERT INTO chain_steps (step) VALUES (3)");
    const { first, lost } = await aSaveThatLosesTheRace(() => [chainedStep(1), unchained]);

    expect(first.saved).toBe(true);
    await expect(lost).rejects.toThrow("ran without it (the batch has landed)");
    // The first save's 1 and 3, then the lost save's stray 3: it landed, though the save failed.
    expect(await stepsWritten()).toEqual([1, 3, 3]);
  });
});
