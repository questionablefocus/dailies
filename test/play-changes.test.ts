import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { createPlays, type PlayChange } from "../server/plays/plays";
import { guessworkPlays } from "./fixture-plays";
import { daysFromToday, publishFixturePuzzle } from "./support";

describe("Plays' port for other contexts' writes", () => {
  it("hears of every save that writes a play, with on_the_day before and after, even when the outcome stays the same", async () => {
    const yesterday = daysFromToday(-1);
    const puzzle = await publishFixturePuzzle("word-guess", yesterday);
    const heard: PlayChange[] = [];
    const plays = createPlays(env.DB, {
      writeOnPlayChange: (change) => {
        heard.push(change);
        return [];
      },
    });
    const solvedInOne = guessworkPlays.solvedInOne(yesterday);
    const saveOn = (localDate: string) =>
      plays.saveProgress({ playerId: "player-on-two-devices", puzzle, snapshot: solvedInOne, localDate });

    await saveOn(daysFromToday(0));
    await saveOn(yesterday);
    await saveOn(yesterday);

    const solved = { solved: true, guesses: 1 };
    const common = {
      playerId: "player-on-two-devices",
      puzzleId: puzzle.id,
      game: "word-guess",
      puzzleDate: yesterday,
    };
    expect(heard).toEqual([
      {
        ...common,
        before: undefined,
        after: solved,
        onTheDayBefore: false,
        onTheDayAfter: false,
        savedAt: expect.any(String),
      },
      {
        ...common,
        before: solved,
        after: solved,
        onTheDayBefore: false,
        onTheDayAfter: true,
        savedAt: expect.any(String),
      },
    ]);
  });
});
