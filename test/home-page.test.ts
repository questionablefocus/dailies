import { describe, expect, it } from "vitest";

import { games } from "../games/catalog";
import {
  guessworkPlays,
  numberCrossPlays,
  sudokuPlays,
  sumStrikePlays,
  targetPlays,
  wordsmithPlays,
} from "./fixture-plays";
import { storePlaySavedWithBankedTries, storeWordsmithPlayFromBeforeGoalWords } from "./legacy-plays";
import { daysFromToday, newPlayer, playerIdFrom, publishFixturePuzzle, requestAsPlayer, visibleText } from "./support";

/** Worker tests run on Wed 10 Mar 2027: puzzle #73 of Guesswork and Wordsmith, and #72 of Target and Sum Strike. */
const today = () => daysFromToday(0);

/** The markup inside the home page card that links to a game. */
function cardHtml(html: string, slug: string): string {
  const card = html.match(new RegExp(`<a[^>]*href="/${slug}"[^>]*>(.*?)</a>`, "s"))?.[1];
  if (card === undefined) throw new Error(`No card links to /${slug}`);
  return card;
}

/** The visible text of the home page card that links to a game, with tags and whitespace collapsed. */
function cardText(html: string, slug: string): string {
  return visibleText(cardHtml(html, slug));
}

/** The text of the page's main heading. */
function mainHeading(html: string): string {
  const heading = html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1];
  if (heading === undefined) throw new Error("The page has no h1");
  return visibleText(heading);
}

/** The HTML of a puzzle list labelled `label` (Recent puzzles on the home page). */
function recentListHtml(html: string, gameName: string): string {
  const list = html.match(new RegExp(`<ul aria-label="Recent ${gameName} puzzles".*?</ul>`, "s"))?.[0];
  if (list === undefined) throw new Error(`No Recent ${gameName} puzzles list`);
  return list;
}

/** All link targets and visible text inside a game's Recent puzzles list. */
function recentLinks(html: string, gameName: string): { href: string; html: string; text: string }[] {
  const list = recentListHtml(html, gameName);
  return [...list.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gs)].map(([, href, inner]) => ({
    href: href!,
    html: inner!,
    text: visibleText(inner!),
  }));
}

async function publishTodaysPuzzles() {
  await Promise.all(games.map((game) => publishFixturePuzzle(game.slug, today())));
}

describe("home page", () => {
  it("is server-rendered with the site title and invites a new player to play today's puzzle of each game", async () => {
    await publishTodaysPuzzles();
    const response = await requestAsPlayer("/");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("<title>Dailies: free daily word and number puzzles</title>");
    for (const game of games) {
      const text = cardText(html, game.slug);
      expect(text).toContain(game.name);
      expect(text).toContain(game.tagline);
      expect(text).toContain("Play");
      expect(text).not.toContain("In progress");
      expect(text).not.toContain("Done");
    }
  });

  it("shows today's date once, at the top of the page, rather than on each card", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();

    const html = await player.page("/");

    expect(mainHeading(html)).toContain("Wednesday 10 March");
    for (const { slug } of games) {
      expect(cardText(html, slug)).not.toMatch(/Wed|Mar/);
    }
  });

  it("marks each game's card with its own icon, hidden from screen readers", async () => {
    const player = await newPlayer();

    const html = await player.page("/");

    const icons = games.map(({ slug }) => {
      const svg = cardHtml(html, slug).match(/<svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>/s)?.[0];
      expect(svg, `${slug} card has an aria-hidden SVG icon`).toBeDefined();
      return svg!;
    });
    expect(new Set(icons).size).toBe(games.length);
  });

  it("shows how far the player has got with today's puzzles", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("word-guess", today(), guessworkPlays.threeGuesses(today()));
    await player.saveProgress("anagram", today(), wordsmithPlays.pangramOnly(today()));
    await player.saveProgress("target", today(), targetPlays.startedNotSolved(today()));

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toContain("In progress");
    expect(cardText(html, "anagram")).toContain("In progress");
    expect(cardText(html, "target")).toContain("In progress");
  });

  it("shows a Sum Strike play in progress until it is solved", async () => {
    await publishTodaysPuzzles();
    const playing = await newPlayer();
    const solver = await newPlayer();
    await playing.saveProgress("sum-strike", today(), sumStrikePlays.oneMistake(today()));
    await solver.saveProgress("sum-strike", today(), sumStrikePlays.solvedMistakeFree(today()));

    expect(cardText(await playing.page("/"), "sum-strike")).toContain("In progress");
    expect(cardText(await solver.page("/"), "sum-strike")).toContain("Done");
  });

  it("shows a Sudoku play in progress until it is solved", async () => {
    await publishTodaysPuzzles();
    const playing = await newPlayer();
    const solver = await newPlayer();
    await playing.saveProgress("sudoku", today(), sudokuPlays.oneMove(today()));
    await solver.saveProgress("sudoku", today(), sudokuPlays.solved(today()));

    expect(cardText(await playing.page("/"), "sudoku")).toContain("In progress");
    expect(cardText(await solver.page("/"), "sudoku")).toContain("Done");
  });

  it("shows a Number Cross play in progress until it is solved", async () => {
    await publishTodaysPuzzles();
    const playing = await newPlayer();
    const solver = await newPlayer();
    await playing.saveProgress("number-cross", today(), numberCrossPlays.oneMove(today()));
    await solver.saveProgress("number-cross", today(), numberCrossPlays.solved(today()));

    expect(cardText(await playing.page("/"), "number-cross")).toContain("In progress");
    expect(cardText(await solver.page("/"), "number-cross")).toContain("Done");
  });

  it("shows a solved Target puzzle as done", async () => {
    await publishTodaysPuzzles();
    const solver = await newPlayer();
    await solver.saveProgress("target", today(), targetPlays.solvedOnPar(today()));

    expect(cardText(await solver.page("/"), "target")).toContain("Done");
  });

  it("shows Target plays saved with banked tries as done once solved, otherwise in progress", async () => {
    await publishTodaysPuzzles();
    const solver = await newPlayer();
    const banker = await newPlayer();
    await storePlaySavedWithBankedTries(solver.playerId, "solvedInTwoTries");
    await storePlaySavedWithBankedTries(banker.playerId, "bankedTwoTries");

    expect(cardText(await solver.page("/"), "target")).toContain("Done");
    expect(cardText(await banker.page("/"), "target")).toContain("In progress");
  });

  it("shows a Wordsmith puzzle as done once every goal word is found", async () => {
    await publishTodaysPuzzles();
    const player = await newPlayer();
    await player.saveProgress("anagram", today(), wordsmithPlays.goalWordsOnly(today()));

    expect(cardText(await player.page("/"), "anagram")).toContain("Done");
  });

  it("shows a Wordsmith play saved before goal words as done once every word was found", async () => {
    await publishTodaysPuzzles();
    const everyWord = await newPlayer();
    const someWords = await newPlayer();
    await storeWordsmithPlayFromBeforeGoalWords(everyWord.playerId, "every-word");
    await storeWordsmithPlayFromBeforeGoalWords(someWords.playerId, "wordy");

    expect(cardText(await everyWord.page("/"), "anagram")).toContain("Done");
    expect(cardText(await someWords.page("/"), "anagram")).toContain("In progress");
  });

  it("shows a finished Guesswork puzzle as done, solved or missed, without saying which", async () => {
    await publishTodaysPuzzles();
    const winner = await newPlayer();
    const loser = await newPlayer();
    await winner.saveProgress("word-guess", today(), guessworkPlays.solvedInFour(today()));
    await loser.saveProgress("word-guess", today(), guessworkPlays.lost(today()));

    expect(cardText(await winner.page("/"), "word-guess")).toContain("Done");
    expect(cardText(await loser.page("/"), "word-guess")).toContain("Done");
  });

  it("shows the current streak once the player has one", async () => {
    await Promise.all([2, 1, 0].map((days) => publishFixturePuzzle("word-guess", daysFromToday(-days))));
    await publishFixturePuzzle("anagram", today());
    const player = await newPlayer();
    await player.playOnTheDay("word-guess", [2, 1, 0], guessworkPlays.solvedInFour);

    const html = await player.page("/");

    expect(cardText(html, "word-guess")).toContain("3-day streak");
    expect(cardText(html, "anagram")).not.toContain("streak");
  });

  it("still links to each game when no puzzle has been published for today", async () => {
    const player = await newPlayer();

    const html = await player.page("/");

    for (const game of games) {
      const text = cardText(html, game.slug);
      expect(text).toContain("Today's puzzle is on its way");
      expect(text).toContain("Play");
    }
  });

  it("gives a first-time visitor a player cookie and is never cached", async () => {
    const response = await requestAsPlayer("/");

    expect(response.status).toBe(200);
    expect(playerIdFrom(response)).toBeDefined();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("recent puzzles on the home page", () => {
  it("lists the last 7 days of each game, newest first, with how far the player got with each", async () => {
    await Promise.all(
      [0, 1, 2, 3, 4, 5, 6, 7].flatMap((days) => [
        publishFixturePuzzle("word-guess", daysFromToday(-days)),
        publishFixturePuzzle("anagram", daysFromToday(-days)),
      ]),
    );
    const player = await newPlayer();
    await player.saveProgress("word-guess", daysFromToday(-1), guessworkPlays.solvedInFour(daysFromToday(-1)));
    await player.saveProgress("word-guess", daysFromToday(-2), guessworkPlays.threeGuesses(daysFromToday(-2)));
    await player.saveProgress("anagram", daysFromToday(-3), wordsmithPlays.pangramOnly(daysFromToday(-3)));

    const html = await player.page("/");

    const guessworkRecent = recentLinks(html, "Guesswork");
    expect(guessworkRecent.map((item) => item.href)).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((days) => `/word-guess/${daysFromToday(-days)}`),
    );
    expect(guessworkRecent[0]?.text).toContain("Play");
    expect(guessworkRecent[1]?.text).toContain("Done");
    expect(guessworkRecent[2]?.text).toContain("In progress");
    expect(recentLinks(html, "Wordsmith")[3]?.text).toContain("In progress");
    expect(html).not.toContain(`/${daysFromToday(-7)}"`);
    expect(html).toMatch(/<a[^>]*href="\/archive"[^>]*>Browse the archive<\/a>/);
  });

  it("shows recent puzzle status badges for Target, Sum Strike, Sudoku and Number Cross", async () => {
    const yesterday = daysFromToday(-1);
    await Promise.all(
      (["target", "sum-strike", "sudoku", "number-cross"] as const).flatMap((game) => [
        publishFixturePuzzle(game, today()),
        publishFixturePuzzle(game, yesterday),
      ]),
    );
    const player = await newPlayer();
    await player.saveProgress("target", today(), targetPlays.startedNotSolved(today()));
    await player.saveProgress("target", yesterday, targetPlays.solvedOnPar(yesterday));
    await player.saveProgress("sum-strike", today(), sumStrikePlays.oneStrike(today()));
    await player.saveProgress("sum-strike", yesterday, sumStrikePlays.solvedMistakeFree(yesterday));
    await player.saveProgress("sudoku", today(), sudokuPlays.oneMove(today()));
    await player.saveProgress("sudoku", yesterday, sudokuPlays.solved(yesterday));
    await player.saveProgress("number-cross", today(), numberCrossPlays.oneMove(today()));
    await player.saveProgress("number-cross", yesterday, numberCrossPlays.solved(yesterday));

    const html = await player.page("/");

    for (const gameName of ["Target", "Sum Strike", "Sudoku", "Number Cross"]) {
      const items = recentLinks(html, gameName);
      expect(items).toHaveLength(2);
      expect(items[0]?.text).toContain("In progress");
      expect(items[1]?.text).toContain("Done");
    }
  });

  it("includes each day's full date alongside its short label", async () => {
    await Promise.all([0, 1, 2].map((days) => publishFixturePuzzle("word-guess", daysFromToday(-days))));
    const player = await newPlayer();

    const html = await player.page("/");

    const items = recentLinks(html, "Guesswork");
    expect(items[0]?.html).toContain(`dateTime="${daysFromToday(0)}"`);
    expect(items[0]?.text).toContain("Today, Wed 10 Mar");
    expect(items[1]?.text).toContain("Yesterday, Tue 9 Mar");
    expect(items[2]?.text).toContain("Mon 8 Mar");
  });

  it("skips days with no published puzzle", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(-2));
    const player = await newPlayer();

    const html = await player.page("/");

    const items = recentLinks(html, "Guesswork");
    expect(items.map((item) => item.href)).toEqual([`/word-guess/${daysFromToday(-2)}`]);
    expect(items[0]?.text).toContain("Play");
    expect(visibleText(html)).toContain("Wordsmith No puzzles yet.");
  });
});
