import { describe, expect, it } from "vitest";

import { strike, STRUCK_CELLS, threeMistakes } from "../games/sum-strike/test-puzzles";
import { puzzle803 } from "../games/target/test-puzzles";
import { storePlaySavedWithBankedTries } from "./stored-target-plays";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  newPlayer,
  playerIdFrom,
  publishFixturePuzzle,
  requestAsPlayer,
  visibleText,
} from "./support";

/** Worker tests run on Wed 10 Mar 2027: puzzle #73 of Guesswork and Wordsmith, and #72 of Target and Strikeout. */
const today = () => daysFromToday(0);

/** Today's fixture Guesswork answer is "crane"; the fixture Wordsmith puzzle reaches "Wordy" with its pangram. */
const threeGuesses = { guesses: ["slate", "pious", "house"] };
const solvedInFourOn = (date: string) => ({ guesses: ["slate", "pious", "house", fixtureAnswerOn(date)] });
const solvedInFour = { guesses: ["slate", "pious", "house", "crane"] };
const lost = { guesses: ["slate", "pious", "house", "plant", "mouse", "light"] };
const pangramOnly = { foundWords: ["central"] };
/** Today's fixture Target puzzle is `puzzle803`: 100 8 7 5 3 2, target 803, par 3. */
const startedNotSolved = { started: true, steps: [] };
const solvedOnPar = { started: true, steps: puzzle803.solution };

/** The visible text of the home page card that links to a game, with tags and whitespace collapsed. */
function cardText(html: string, slug: string): string {
  const card = html.match(new RegExp(`<a[^>]*href="/${slug}"[^>]*>(.*?)</a>`, "s"))?.[1];
  if (card === undefined) throw new Error(`No card links to /${slug}`);
  return visibleText(card);
}

async function publishTodaysPuzzles() {
  await Promise.all([
    publishFixturePuzzle("word-guess", today()),
    publishFixturePuzzle("anagram", today()),
    publishFixturePuzzle("target", today()),
    publishFixturePuzzle("sum-strike", today()),
  ]);
}

describe("home page", () => {
  it("invites a new player to play today's puzzle of each game", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toBe(
      "Guesswork Find the hidden five-letter word in six guesses. #73 · Wed 10 Mar Play",
    );
    expect(cardText(html, "anagram")).toBe(
      "Wordsmith Find seven goal words from seven letters, then keep going. #73 · Wed 10 Mar Play",
    );
    expect(cardText(html, "target")).toBe(
      "Target Combine six numbers to hit a target from 101 to 999. #72 · Wed 10 Mar Play",
    );
    expect(cardText(html, "sum-strike")).toBe(
      "Strikeout Strike out digits until every row and column hits its target. #72 · Wed 10 Mar Play",
    );
  });

  it("shows how far the player has got with today's puzzles", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("word-guess", today(), threeGuesses);
    await player.saveProgress("anagram", today(), pangramOnly);
    await player.saveProgress("target", today(), startedNotSolved);

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toContain("In progress 3 of 6 guesses");
    expect(cardText(html, "anagram")).toContain("In progress 1 of 7 goal words · Wordy · 1 word");
    expect(cardText(html, "target")).toContain("In progress Not solved yet");
  });

  it("shows how a Strikeout play stands: lives left while playing, and solved", async () => {
    await publishTodaysPuzzles();
    const playing = await newPlayer();
    const solver = await newPlayer();
    await playing.saveProgress("sum-strike", today(), { moves: [threeMistakes[0]!] });
    await solver.saveProgress("sum-strike", today(), { moves: STRUCK_CELLS.map(strike) });

    expect(cardText(await playing.page("/"), "sum-strike")).toContain("In progress 2 lives left");
    expect(cardText(await solver.page("/"), "sum-strike")).toContain("Done Solved · No mistakes");
  });

  it("shows a solved Target puzzle as done", async () => {
    await publishTodaysPuzzles();
    const solver = await newPlayer();
    await solver.saveProgress("target", today(), solvedOnPar);

    expect(cardText(await solver.page("/"), "target")).toContain("Done Solved · On par");
  });

  it("shows Target plays saved with banked tries: solved with the numbers used, or not solved yet", async () => {
    await publishTodaysPuzzles();
    const solver = await newPlayer();
    const banker = await newPlayer();
    await storePlaySavedWithBankedTries(solver.playerId, "solvedInTwoTries");
    await storePlaySavedWithBankedTries(banker.playerId, "bankedTwoTries");

    expect(cardText(await solver.page("/"), "target")).toContain("Done Solved · 4 numbers");
    expect(cardText(await banker.page("/"), "target")).toContain("In progress Not solved yet");
  });

  it("shows a Wordsmith puzzle as done once every goal word is found", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("anagram", today(), { foundWords: fixtureGoalWordsOn(today()) });

    expect(cardText(await player.page("/"), "anagram")).toContain("Done Lexicon · 7 words");
  });

  it("shows a finished Guesswork puzzle as done, solved or missed", async () => {
    await publishTodaysPuzzles();
    const winner = await newPlayer();
    const loser = await newPlayer();
    await winner.saveProgress("word-guess", today(), solvedInFour);
    await loser.saveProgress("word-guess", today(), lost);

    expect(cardText(await winner.page("/"), "word-guess")).toContain("Done Solved in 4");
    expect(cardText(await loser.page("/"), "word-guess")).toContain("Done Missed it");
  });

  it("shows the current streak once the player has one", async () => {
    await Promise.all([2, 1, 0].map((days) => publishFixturePuzzle("word-guess", daysFromToday(-days))));
    await publishFixturePuzzle("anagram", today());
    const player = await newPlayer();
    await player.playEachOnTheDay(
      "word-guess",
      [2, 1, 0].map((days) => ({ date: daysFromToday(-days), progress: solvedInFourOn(daysFromToday(-days)) })),
    );

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toContain("3-day streak");
    expect(cardText(html, "anagram")).not.toContain("streak");
  });

  it("still links to each game when no puzzle has been published for today", async () => {
    const player = await newPlayer();

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toContain("Today's puzzle is on its way Play");
    expect(cardText(html, "anagram")).toContain("Today's puzzle is on its way Play");
    expect(cardText(html, "target")).toContain("Today's puzzle is on its way Play");
    expect(cardText(html, "sum-strike")).toContain("Today's puzzle is on its way Play");
  });

  it("gives a first-time visitor a player cookie and is never cached", async () => {
    const response = await requestAsPlayer("/");

    expect(response.status).toBe(200);
    expect(playerIdFrom(response)).toBeDefined();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});

function recentListText(html: string, gameName: string): string {
  const list = html.match(new RegExp(`<ul aria-label="Recent ${gameName} puzzles".*?</ul>`, "s"))?.[0];
  if (list === undefined) throw new Error(`No recent puzzles list for ${gameName}`);
  return visibleText(list);
}

describe("recent puzzles on the home page", () => {
  it("lists the last 7 days of each game, newest first, with how the player did on each", async () => {
    await Promise.all(
      [0, 1, 2, 3, 4, 5, 6, 7].flatMap((days) => [
        publishFixturePuzzle("word-guess", daysFromToday(-days)),
        publishFixturePuzzle("anagram", daysFromToday(-days)),
      ]),
    );
    const player = await newPlayer();
    await player.saveProgress("word-guess", daysFromToday(-1), solvedInFourOn(daysFromToday(-1)));
    await player.saveProgress("word-guess", daysFromToday(-2), threeGuesses);
    await player.saveProgress("anagram", daysFromToday(-3), {
      foundWords: fixtureAnagramPuzzleOn(daysFromToday(-3)).pangrams,
    });

    const html = await player.page("/");

    expect(recentListText(html, "Guesswork")).toBe(
      "#73 · Wed 10 Mar Play #72 · Tue 9 Mar Done Solved in 4 #71 · Mon 8 Mar In progress 3 of 6 guesses " +
        "#70 · Sun 7 Mar Play #69 · Sat 6 Mar Play #68 · Fri 5 Mar Play #67 · Thu 4 Mar Play",
    );
    expect(recentListText(html, "Wordsmith")).toContain(
      "#70 · Sun 7 Mar In progress 1 of 7 goal words · Wordy · 1 word",
    );
    expect(html).toContain(`href="/word-guess/${daysFromToday(-1)}"`);
    expect(html).toContain(`href="/anagram/${daysFromToday(-6)}"`);
    expect(html).not.toContain(`/${daysFromToday(-7)}"`);
    expect(visibleText(html)).toContain("Older puzzles: archive coming soon");
  });

  it("skips days with no published puzzle", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(-2));
    const player = await newPlayer();

    const html = await player.page("/");

    expect(recentListText(html, "Guesswork")).toBe("#71 · Mon 8 Mar Play");
    expect(visibleText(html)).toContain("Wordsmith No puzzles yet.");
  });
});
