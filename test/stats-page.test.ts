import { beforeEach, describe, expect, it } from "vitest";

import { games } from "../games/catalog";
import {
  guessworkPlays,
  numberCrossPlays,
  sudokuPlays,
  sumStrikePlays,
  targetPlays,
  wordsmithPlays,
} from "./fixture-plays";
import { daysFromToday, newPlayer, publishFixturePuzzle, requestAsPlayer, visibleText } from "./support";

/** Finds a game's stats section by its visible heading rather than an internal id. */
function sectionText(html: string, gameName: string): string {
  const sections = [...html.matchAll(/<section\b[^>]*>(.*?)<\/section>/gs)].map(([, inner]) => inner!);
  const match = sections.find((inner) => {
    const heading = inner.match(/<h2[^>]*>(.*?)<\/h2>/s)?.[1];
    return heading !== undefined && visibleText(heading) === gameName;
  });
  if (match === undefined) throw new Error(`No stats section headed "${gameName}"`);
  return visibleText(match);
}

function missingStats(text: string, pairs: readonly (readonly [label: string, value: number | string])[]): string[] {
  return pairs.map(([label, value]) => `${label} ${value}`).filter((stat) => !text.includes(stat));
}

beforeEach(async () => {
  const dates = [0, 1, 2].map((days) => daysFromToday(-days));
  await Promise.all(dates.flatMap((date) => games.map((game) => publishFixturePuzzle(game.slug, date))));
});

describe("stats page", () => {
  it("tells a new player their stats will appear once they play", async () => {
    const player = await newPlayer();

    const text = visibleText(await player.page("/stats"));

    expect(text).toContain("Your stats");
    expect(text).toContain("No stats yet");
    for (const game of games) {
      expect(text).toContain(`Play ${game.name}`);
    }
  });

  it("shows Guesswork streaks, wins and the guess distribution", async () => {
    const player = await newPlayer();
    await player.playDailyUpToToday("word-guess", [
      guessworkPlays.solvedInTwo,
      guessworkPlays.lost,
      guessworkPlays.solvedInFour,
    ]);

    const text = sectionText(await player.page("/stats"), "Guesswork");

    expect(
      missingStats(text, [
        ["Played", 3],
        ["Current streak", 3],
        ["Best streak", 3],
        ["Wins", 2],
        ["Win %", 67],
        ["Current win streak", 1],
        ["Best win streak", 1],
      ]),
    ).toEqual([]);
    expect(text).toContain("Guess distribution");
    expect(text).toContain("2 1");
    expect(text).toContain("4 1");
    expect(text).toContain("X 1");
  });

  it("shows Wordsmith words, pangrams, best score and milestones reached", async () => {
    const player = await newPlayer();
    await player.playDailyUpToToday("anagram", [wordsmithPlays.goalWordsOnly, wordsmithPlays.twoShortWords]);

    const text = sectionText(await player.page("/stats"), "Wordsmith");

    expect(
      missingStats(text, [
        ["Played", 2],
        ["Current streak", 1],
        ["Best streak", 1],
        ["Puzzles done", 1],
        ["Words found", 9],
        ["Pangrams", 1],
        ["Best score", 37],
        ["Getting going", 2],
        ["Lexicon", 1],
        ["Every word", 0],
      ]),
    ).toEqual([]);
  });

  it("shows Target solves, solve rate and puzzles on par", async () => {
    const player = await newPlayer();
    await player.playDailyUpToToday("target", [
      targetPlays.startedNotSolved,
      targetPlays.solvedOnPar,
      targetPlays.solvedOverParToday,
    ]);

    const text = sectionText(await player.page("/stats"), "Target");

    expect(
      missingStats(text, [
        ["Played", 3],
        ["Current streak", 2],
        ["Best streak", 2],
        ["Solved", 2],
        ["Solve %", 67],
        ["On par", 1],
      ]),
    ).toEqual([]);
  });

  it("shows Sum Strike solves, solve rate, mistake-free solves and average restarts", async () => {
    const player = await newPlayer();
    await player.playDailyUpToToday("sum-strike", [
      sumStrikePlays.solvedMistakeFree,
      sumStrikePlays.restartedThenSolved,
      sumStrikePlays.oneStrike,
    ]);

    const text = sectionText(await player.page("/stats"), "Sum Strike");

    expect(
      missingStats(text, [
        ["Played", 3],
        ["Current streak", 2],
        ["Best streak", 2],
        ["Solved", 2],
        ["Solve %", 67],
        ["No mistakes", 1],
        ["Average restarts", 0.3],
      ]),
    ).toEqual([]);
  });

  it("shows Sudoku solves and solve rate for each difficulty played", async () => {
    const player = await newPlayer();
    // Today (Wed) is hard; Mon and Tue are medium.
    await player.playDailyUpToToday("sudoku", [sudokuPlays.oneMove, sudokuPlays.solved, sudokuPlays.solved]);

    const text = sectionText(await player.page("/stats"), "Sudoku");

    expect(
      missingStats(text, [
        ["Played", 3],
        ["Current streak", 2],
        ["Best streak", 2],
        ["Solved", 2],
        ["Solve %", 67],
        ["Medium solve %", 50],
        ["Hard solve %", 100],
      ]),
    ).toEqual([]);
    expect(text).not.toContain("Expert solve %");
  });

  it("shows Number Cross solves, solve rate by size played and mistake-free solves", async () => {
    const player = await newPlayer();
    // Today (Wed) is medium; Mon and Tue are small.
    await player.playDailyUpToToday("number-cross", [
      numberCrossPlays.oneMistake,
      numberCrossPlays.mistakeThenSolved,
      numberCrossPlays.solved,
    ]);

    const text = sectionText(await player.page("/stats"), "Number Cross");

    expect(
      missingStats(text, [
        ["Played", 3],
        ["Current streak", 2],
        ["Best streak", 2],
        ["Solved", 2],
        ["Solve %", 67],
        ["Small solve %", 50],
        ["Medium solve %", 100],
        ["No mistakes", 1],
      ]),
    ).toEqual([]);
    expect(text).not.toContain("Large solve %");
  });

  it("invites the player to try a game they haven't played yet", async () => {
    const player = await newPlayer();
    await player.playDailyUpToToday("word-guess", [guessworkPlays.solvedInTwo]);

    const text = sectionText(await player.page("/stats"), "Wordsmith");

    expect(text).toContain("You haven't played Wordsmith yet.");
    expect(text).toContain("Play today's Wordsmith");
  });

  it("is never cached", async () => {
    const response = await requestAsPlayer("/stats");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
