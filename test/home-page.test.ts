import { describe, expect, it } from "vitest";

import { daysFromToday, newPlayer, playerIdFrom, publishFixturePuzzle, requestAsPlayer } from "./support";

/** Worker tests run on Wed 10 Mar 2027, puzzle #73 of both games. */
const today = () => daysFromToday(0);

/** The fixture Guesswork answer is "crane"; the fixture Wordsmith puzzle reaches "Wordy" with its pangram. */
const threeGuesses = { guesses: ["slate", "pious", "house"] };
const solvedInFour = { guesses: ["slate", "pious", "house", "crane"] };
const lost = { guesses: ["slate", "pious", "house", "plant", "mouse", "light"] };
const pangramOnly = { foundWords: ["central"] };

/** The visible text of the home page card that links to a game, with tags and whitespace collapsed. */
function cardText(html: string, slug: string): string {
  const card = html.match(new RegExp(`<a[^>]*href="/${slug}"[^>]*>(.*?)</a>`, "s"))?.[1];
  if (card === undefined) throw new Error(`No card links to /${slug}`);
  return card
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function publishTodaysPuzzles() {
  await Promise.all([publishFixturePuzzle("word-guess", today()), publishFixturePuzzle("anagram", today())]);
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
      "Wordsmith Make as many words as you can from seven letters. #73 · Wed 10 Mar Play",
    );
  });

  it("shows how far the player has got with today's puzzles", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("word-guess", today(), threeGuesses);
    await player.saveProgress("anagram", today(), pangramOnly);

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toContain("In progress 3 of 6 guesses");
    expect(cardText(html, "anagram")).toContain("In progress Wordy · 1 word");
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
    // One day at a time: saving on the day moves the shared clock.
    await [2, 1, 0].reduce(
      (previous, days) =>
        previous.then(async () => {
          const saved = await player.saveProgressOnTheDay("word-guess", daysFromToday(-days), solvedInFour);
          expect(saved.status).toBe(200);
        }),
      Promise.resolve(),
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
  });

  it("gives a first-time visitor a player cookie", async () => {
    const response = await requestAsPlayer("/");

    expect(response.status).toBe(200);
    expect(playerIdFrom(response)).toBeDefined();
  });
});
