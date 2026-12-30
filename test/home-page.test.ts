import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { isPangram, totalScore } from "../games/anagram/scoring";
import { solvingMoves } from "../games/sudoku/test-puzzles";
import { strike, STRUCK_CELLS, threeMistakes } from "../games/sum-strike/test-puzzles";
import { puzzle803 } from "../games/target/test-puzzles";
import { createPlayRepository } from "../server/plays/play-repository";
import { storePlaySavedWithBankedTries } from "./stored-target-plays";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  newPlayer,
  playerIdFrom,
  publishFixturePuzzle,
  puzzleCatalog,
  requestAsPlayer,
  visibleText,
} from "./support";

/** Worker tests run on Wed 10 Mar 2027: puzzle #73 of Guesswork and Wordsmith, and #72 of Target and Sum Strike. */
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

/**
 * Stores a play of today's Wordsmith puzzle as production stored it before goal words (2026-12-30): never finished,
 * and an outcome with no goal progress.
 */
async function storeWordsmithPlayFromBeforeGoalWords(playerId: string, milestone: "every-word" | "wordy") {
  const puzzle = await puzzleCatalog().find("anagram", today());
  if (!puzzle) throw new Error("Today's Wordsmith puzzle isn't published");
  const { words } = fixtureAnagramPuzzleOn(today());
  const foundWords = milestone === "every-word" ? words : words.slice(0, 1);
  const inserted = await createPlayRepository(env.DB).insert({
    id: crypto.randomUUID(),
    playerId,
    puzzleId: puzzle.id,
    game: "anagram",
    puzzleDate: today(),
    status: "in_progress",
    progress: { foundWords },
    outcome: {
      words: foundWords.length,
      score: totalScore(foundWords),
      milestone,
      pangramsFound: foundWords.filter(isPangram).length,
    },
    onTheDay: false,
    startedAt: `${today()}T11:00:00.000Z`,
    updatedAt: `${today()}T12:00:00.000Z`,
    finishedAt: null,
  });
  if (!inserted) throw new Error("The Wordsmith play wasn't stored");
}

/** The visible text of the home page card that links to a game, with tags and whitespace collapsed. */
function cardText(html: string, slug: string): string {
  const card = html.match(new RegExp(`<a[^>]*href="/${slug}"[^>]*>(.*?)</a>`, "s"))?.[1];
  if (card === undefined) throw new Error(`No card links to /${slug}`);
  return visibleText(card);
}

/** A card's text up to its play's state, leaving out the streak that may follow it. */
function cardWithoutStreak(html: string, slug: string): string {
  return cardText(html, slug).replace(/ \d+-day streak$/, "");
}

async function publishTodaysPuzzles() {
  await Promise.all([
    publishFixturePuzzle("word-guess", today()),
    publishFixturePuzzle("anagram", today()),
    publishFixturePuzzle("target", today()),
    publishFixturePuzzle("sum-strike", today()),
    publishFixturePuzzle("sudoku", today()),
  ]);
}

describe("home page", () => {
  it("invites a new player to play today's puzzle of each game", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toBe(
      "Guesswork Find the hidden five-letter word in six guesses. Wed 10 Mar Play",
    );
    expect(cardText(html, "anagram")).toBe(
      "Wordsmith Find seven goal words from seven letters, then keep going. Wed 10 Mar Play",
    );
    expect(cardText(html, "target")).toBe(
      "Target Combine six numbers to hit a target from 101 to 999. Wed 10 Mar Play",
    );
    expect(cardText(html, "sum-strike")).toBe(
      "Sum Strike Strike out numbers until every row and column hits its target. Wed 10 Mar Play",
    );
    expect(cardText(html, "sudoku")).toBe(
      "Sudoku Fill the grid so every row, column and box holds 1 to 9. Wed 10 Mar Play",
    );
  });

  it("shows how far the player has got with today's puzzles", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("word-guess", today(), threeGuesses);
    await player.saveProgress("anagram", today(), pangramOnly);
    await player.saveProgress("target", today(), startedNotSolved);

    const html = await player.page("/");

    expect(cardWithoutStreak(html, "word-guess")).toMatch(/Wed 10 Mar In progress$/);
    expect(cardWithoutStreak(html, "anagram")).toMatch(/Wed 10 Mar In progress$/);
    expect(cardWithoutStreak(html, "target")).toMatch(/Wed 10 Mar In progress$/);
  });

  it("shows a Sum Strike play in progress until it is solved", async () => {
    await publishTodaysPuzzles();
    const playing = await newPlayer();
    const solver = await newPlayer();
    await playing.saveProgress("sum-strike", today(), { moves: [threeMistakes[0]!] });
    await solver.saveProgress("sum-strike", today(), { moves: STRUCK_CELLS.map(strike) });

    expect(cardWithoutStreak(await playing.page("/"), "sum-strike")).toMatch(/Wed 10 Mar In progress$/);
    expect(cardWithoutStreak(await solver.page("/"), "sum-strike")).toMatch(/Wed 10 Mar Done$/);
  });

  it("shows a Sudoku play in progress until it is solved", async () => {
    await publishTodaysPuzzles();
    const playing = await newPlayer();
    const solver = await newPlayer();
    await playing.saveProgress("sudoku", today(), { moves: solvingMoves.slice(0, 1) });
    await solver.saveProgress("sudoku", today(), { moves: solvingMoves });

    expect(cardWithoutStreak(await playing.page("/"), "sudoku")).toMatch(/Wed 10 Mar In progress$/);
    expect(cardWithoutStreak(await solver.page("/"), "sudoku")).toMatch(/Wed 10 Mar Done$/);
  });

  it("shows a solved Target puzzle as done", async () => {
    await publishTodaysPuzzles();
    const solver = await newPlayer();
    await solver.saveProgress("target", today(), solvedOnPar);

    expect(cardWithoutStreak(await solver.page("/"), "target")).toMatch(/Wed 10 Mar Done$/);
  });

  it("shows Target plays saved with banked tries as done once solved, otherwise in progress", async () => {
    await publishTodaysPuzzles();
    const solver = await newPlayer();
    const banker = await newPlayer();
    await storePlaySavedWithBankedTries(solver.playerId, "solvedInTwoTries");
    await storePlaySavedWithBankedTries(banker.playerId, "bankedTwoTries");

    expect(cardWithoutStreak(await solver.page("/"), "target")).toMatch(/Wed 10 Mar Done$/);
    expect(cardWithoutStreak(await banker.page("/"), "target")).toMatch(/Wed 10 Mar In progress$/);
  });

  it("shows a Wordsmith puzzle as done once every goal word is found", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("anagram", today(), { foundWords: fixtureGoalWordsOn(today()) });

    expect(cardWithoutStreak(await player.page("/"), "anagram")).toMatch(/Wed 10 Mar Done$/);
  });

  it("shows a Wordsmith play saved before goal words as done once every word was found", async () => {
    await publishTodaysPuzzles();
    const everyWord = await newPlayer();
    const someWords = await newPlayer();
    await storeWordsmithPlayFromBeforeGoalWords(everyWord.playerId, "every-word");
    await storeWordsmithPlayFromBeforeGoalWords(someWords.playerId, "wordy");

    expect(cardWithoutStreak(await everyWord.page("/"), "anagram")).toMatch(/Wed 10 Mar Done$/);
    expect(cardWithoutStreak(await someWords.page("/"), "anagram")).toMatch(/Wed 10 Mar In progress$/);
  });

  it("shows a finished Guesswork puzzle as done, solved or missed, without saying which", async () => {
    await publishTodaysPuzzles();
    const winner = await newPlayer();
    const loser = await newPlayer();
    await winner.saveProgress("word-guess", today(), solvedInFour);
    await loser.saveProgress("word-guess", today(), lost);

    expect(cardWithoutStreak(await winner.page("/"), "word-guess")).toMatch(/Wed 10 Mar Done$/);
    expect(cardWithoutStreak(await loser.page("/"), "word-guess")).toMatch(/Wed 10 Mar Done$/);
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
    expect(cardText(html, "sudoku")).toContain("Today's puzzle is on its way Play");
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
  it("lists the last 7 days of each game, newest first, with how far the player got with each", async () => {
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
      "Wed 10 Mar Play Tue 9 Mar Done Mon 8 Mar In progress " +
        "Sun 7 Mar Play Sat 6 Mar Play Fri 5 Mar Play Thu 4 Mar Play",
    );
    expect(recentListText(html, "Wordsmith")).toContain("Sun 7 Mar In progress");
    expect(html).toContain(`href="/word-guess/${daysFromToday(-1)}"`);
    expect(html).toContain(`href="/anagram/${daysFromToday(-6)}"`);
    expect(html).not.toContain(`/${daysFromToday(-7)}"`);
    expect(visibleText(html)).toContain("Older puzzles: archive coming soon");
  });

  it("skips days with no published puzzle", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(-2));
    const player = await newPlayer();

    const html = await player.page("/");

    expect(recentListText(html, "Guesswork")).toBe("Mon 8 Mar Play");
    expect(visibleText(html)).toContain("Wordsmith No puzzles yet.");
  });
});
