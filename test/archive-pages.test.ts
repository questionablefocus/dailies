import { describe, expect, it, vi } from "vitest";

import { games } from "../games/catalog";
import {
  fixtureAnswerOn,
  newPlayer,
  playerCookies,
  publishFixturePuzzle,
  puzzleListText,
  requestAsPlayer,
  visibleText,
} from "./support";

/** The tests' today is Wed 10 Mar 2027; Guesswork's first puzzle was on 28 Dec 2026. */
const solvedInOne = (date: string) => ({ guesses: [fixtureAnswerOn(date)] });

/** Where the link a screen reader names `name` goes (its text, the parts hidden from screen readers left out). */
function linkNamed(html: string, name: string): string | undefined {
  const links = [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gs)];
  return links.find(([, , text]) => spokenText(text!) === name)?.[1];
}

function spokenText(html: string): string {
  return visibleText(html.replace(/<span aria-hidden="true">.*?<\/span>/gs, ""));
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a[^>]*href="([^"]+)"/g)].map((match) => match[1]!);
}

describe("the archive's front page", () => {
  it("lists every game, linking to its archive", async () => {
    const response = await requestAsPlayer("/archive");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(html).toContain("<title>Archive | Dailies</title>");
    for (const game of games) expect(linksIn(html)).toContain(`/archive/${game.slug}`);
    expect(visibleText(html)).toContain("Guesswork Find the hidden five-letter word in six guesses. Since 28 Dec 2026");
  });

  it("lists a game whose first puzzle is after the player's today as coming soon, without a link", async () => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));

    const html = await (await requestAsPlayer("/archive")).text();

    expect(visibleText(html)).toContain(
      "Number Cross Place the missing numbers so every sum in the grid is true. Coming soon",
    );
    expect(linksIn(html)).not.toContain("/archive/number-cross");
    expect(linksIn(html)).toContain("/archive/sudoku");
  });
});

describe("a game's archive", () => {
  it("is this month's puzzles up to the player's today, newest first, with how far the player got with each", async () => {
    await Promise.all(
      ["2027-03-01", "2027-03-02", "2027-03-04", "2027-03-10", "2027-03-11"].map((date) =>
        publishFixturePuzzle("word-guess", date),
      ),
    );
    const player = await newPlayer();
    await player.saveProgress("word-guess", "2027-03-02", solvedInOne("2027-03-02"));
    await player.saveProgress("word-guess", "2027-03-04", { guesses: ["slate"] });

    const response = await player.request("/archive/word-guess");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(html).toContain("<title>Guesswork archive · March 2027 | Dailies</title>");
    expect(linkNamed(html, "Archive")).toBe("/archive");
    expect(puzzleListText(html, "Guesswork puzzles, March 2027")).toBe(
      "Today Play Thu In progress Tue 2 Mar Done Mon 1 Mar Play",
    );
    expect(linksIn(html)).toContain("/word-guess/2027-03-02");
    expect(linksIn(html)).not.toContain("/word-guess/2027-03-11");
  });

  it("shows another month at its own path, between links to the months either side", async () => {
    await Promise.all(["2027-01-30", "2027-02-14"].map((date) => publishFixturePuzzle("word-guess", date)));
    const player = await newPlayer();

    const html = await player.page("/archive/word-guess/2027-02");

    expect(puzzleListText(html, "Guesswork puzzles, February 2027")).toBe("Sun 14 Feb Play");
    expect(linkNamed(html, "Jan 2027, older")).toBe("/archive/word-guess/2027-01");
    expect(linkNamed(html, "Mar 2027, newer")).toBe("/archive/word-guess/2027-03");
  });

  it("starts at the game's first puzzle and ends at the player's month, with no links beyond them", async () => {
    const player = await newPlayer();

    const first = await player.page("/archive/word-guess/2026-12");
    const latest = await player.page("/archive/word-guess");

    expect(first).not.toContain(", older<");
    expect(latest).not.toContain(", newer<");
    expect(first).toContain("No puzzles this month.");
  });

  it("links to every month, a row of months per year, marking the one shown", async () => {
    const player = await newPlayer();

    const html = await player.page("/archive/word-guess/2027-01");

    const allMonths = html.slice(html.indexOf('<section aria-labelledby="all-months"'));
    expect(visibleText(allMonths.slice(0, allMonths.indexOf("</section>")))).toBe(
      "All months 2027 Jan 2027 Feb 2027 Mar 2027 2026 Dec 2026",
    );
    expect(allMonths).toMatch(/<a(?=[^>]*href="\/archive\/word-guess\/2027-01")(?=[^>]*aria-current="page")/);
  });

  it("only shows the player's own plays", async () => {
    await publishFixturePuzzle("word-guess", "2027-03-09");
    const someoneElse = await newPlayer();
    await someoneElse.saveProgress("word-guess", "2027-03-09", solvedInOne("2027-03-09"));

    const html = await (await newPlayer()).page("/archive/word-guess");

    expect(puzzleListText(html, "Guesswork puzzles, March 2027")).toBe("Yesterday Play");
  });

  it.each([
    ["a month before the game's first puzzle", "/archive/word-guess/2026-11"],
    ["a month that isn't a month", "/archive/word-guess/2027-13"],
    ["a path that isn't a month", "/archive/word-guess/2027-03-01"],
    ["a game that doesn't exist", "/archive/chess"],
  ])("is the site's 404 for %s", async (_, path) => {
    const response = await requestAsPlayer(path);

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("puzzles, ");
  });

  it("shows the player's latest month for a month after their today, as a link made in another time zone can ask for", async () => {
    await publishFixturePuzzle("word-guess", "2027-03-10");

    const html = await (await newPlayer()).page("/archive/word-guess/2027-04");

    expect(puzzleListText(html, "Guesswork puzzles, March 2027")).toBe("Today Play");
  });

  it("says there are no puzzles yet for a game whose first puzzle is after the player's today", async () => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));

    const response = await requestAsPlayer("/archive/number-cross");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(visibleText(html)).toContain("No Number Cross puzzles yet.");
    expect(html).not.toContain("All months");
  });
});

describe("a game's archive, for a time zone spoofed ahead of every zone on Earth", () => {
  // At 05:00 UTC on 31 Mar 2027 no zone on Earth has reached 1 Apr (it's 19:00 on 31 Mar at UTC+14, and still 30 Mar
  // west of UTC−5); a raw +23:59 would make it 1 Apr.
  const spoofedAhead = playerCookies({ timeZone: "+23:59" });

  it("doesn't list or link a puzzle before its day, even asked for the next month", async () => {
    vi.setSystemTime(new Date("2027-03-31T05:00:00Z"));
    await Promise.all(["2027-03-31", "2027-04-01"].map((date) => publishFixturePuzzle("word-guess", date)));

    const thisMonth = await requestAsPlayer("/archive/word-guess", spoofedAhead);
    const nextMonth = await requestAsPlayer("/archive/word-guess/2027-04", spoofedAhead);

    for (const html of [await thisMonth.text(), await nextMonth.text()]) {
      expect(puzzleListText(html, "Guesswork puzzles, March 2027")).toBe("Today Play");
      expect(linksIn(html)).not.toContain("/word-guess/2027-04-01");
    }
  });
});
