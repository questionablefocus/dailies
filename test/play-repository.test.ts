import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { createPlayRepository } from "../server/plays/play-repository";
import { daysFromToday, fixtureGoalWordsOn, newPlayer, publishFixturePuzzle } from "./support";

const today = () => daysFromToday(0);

beforeEach(async () => {
  await Promise.all([publishFixturePuzzle("word-guess", today()), publishFixturePuzzle("anagram", today())]);
});

/**
 * Direct SQL repository invariants that cannot be forced deterministically through sequential HTTP calls alone:
 * the `MAX(on_the_day, ?)` guard and optimistic-locking `version` column.
 */
describe("play repository SQL guards", () => {
  it("never clears on_the_day once earned even if an update carries onTheDay: false", async () => {
    const player = await newPlayer();
    expect((await player.saveProgress("anagram", today(), { foundWords: fixtureGoalWordsOn(today()) })).status).toBe(
      200,
    );
    const repository = createPlayRepository(env.DB);
    const row = await env.DB.prepare("SELECT puzzle_id FROM plays WHERE player_id = ? AND game = 'anagram'")
      .bind(player.playerId)
      .first<{ puzzle_id: string }>();
    const stored = row && (await repository.find(player.playerId, row.puzzle_id));
    if (!stored?.onTheDay) throw new Error("Expected a play that counted on the day");

    await repository.update({ ...stored, onTheDay: false }, stored.version);

    expect(await (await player.loadPuzzle("anagram", today())).json()).toMatchObject({ play: { onTheDay: true } });
  });

  it("uses the play version column for optimistic locking", async () => {
    const player = await newPlayer();
    expect((await player.saveProgress("word-guess", today(), { guesses: ["slate"] })).status).toBe(200);
    const repository = createPlayRepository(env.DB);
    const row = await env.DB.prepare("SELECT puzzle_id FROM plays WHERE player_id = ? AND game = 'word-guess'")
      .bind(player.playerId)
      .first<{ puzzle_id: string }>();
    const stored = (await repository.find(player.playerId, row!.puzzle_id))!;

    expect(stored.version).toBe(1);
    expect(await repository.update({ ...stored, status: "in_progress" }, 999)).toBe(false);
    expect(await repository.update({ ...stored, status: "in_progress" }, 1)).toBe(true);
    expect((await repository.find(player.playerId, row!.puzzle_id))?.version).toBe(2);
  });
});
