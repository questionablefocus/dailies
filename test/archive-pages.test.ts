import { describe, expect, it, vi } from "vitest";

import {
  fixtureAnswerOn,
  newPlayer,
  playerCookies,
  publishFixturePuzzle,
  requestAsPlayer,
  visibleText,
} from "./support";

/** The tests' today is Wed 10 Mar 2027; Guesswork's first puzzle was on 28 Dec 2026. */
const solvedInOne = (date: string) => ({ guesses: [fixtureAnswerOn(date)] });

/** A month's list of puzzles as it looks, leaving out text only screen readers get. */
function monthListText(html: string, label: string): string {
  const list = html.match(new RegExp(`<ul aria-label="${label}".*?</ul>`, "s"))?.[0];
  if (list === undefined) throw new Error(`No list labelled ${label}`);
  return visibleText(list.replace(/<span class="sr-only">.*?<\/span>/gs, ""));
}

/** Where the link with this accessible label goes. */
function linkLabelled(html: string, label: string): string | undefined {
  const link = html.match(new RegExp(`<a[^>]*aria-label="${label}"[^>]*>`))?.[0];
  return link?.match(/href="([^"]+)"/)?.[1];
}

function linksIn(html: string): string[] {
  return [...html.matchAll(/<a[^>]*href="([^"]+)"/g)].map((match) => match[1]!);
}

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
    expect(monthListText(html, "Guesswork puzzles, March 2027")).toBe(
      "Today Play Thu In progress Tue 2 Mar Done Mon 1 Mar Play",
    );
    expect(linksIn(html)).toContain("/word-guess/2027-03-02");
    expect(linksIn(html)).not.toContain("/word-guess/2027-03-11");
  });

  it("shows another month at its own path, between links to the months either side", async () => {
    await Promise.all(["2027-01-30", "2027-02-14"].map((date) => publishFixturePuzzle("word-guess", date)));
    const player = await newPlayer();

    const html = await player.page("/archive/word-guess/2027-02");

    expect(monthListText(html, "Guesswork puzzles, February 2027")).toBe("Sun 14 Feb Play");
    expect(linkLabelled(html, "Older: January 2027")).toBe("/archive/word-guess/2027-01");
    expect(linkLabelled(html, "Newer: March 2027")).toBe("/archive/word-guess/2027-03");
  });

  it("starts at the game's first puzzle and ends at the player's month, with no links beyond them", async () => {
    const player = await newPlayer();

    const first = await player.page("/archive/word-guess/2026-12");
    const latest = await player.page("/archive/word-guess");

    expect(first).not.toContain("Older:");
    expect(latest).not.toContain("Newer:");
    expect(first).toContain("No puzzles this month.");
  });

  it("links to every month, a row of months per year, marking the one shown", async () => {
    const player = await newPlayer();

    const html = await player.page("/archive/word-guess/2027-01");

    const allMonths = html.slice(html.indexOf('<section aria-labelledby="all-months"'));
    expect(visibleText(allMonths.slice(0, allMonths.indexOf("</section>")))).toBe(
      "All months 2027 Jan Feb Mar 2026 Dec",
    );
    expect(allMonths).toMatch(/<a(?=[^>]*href="\/archive\/word-guess\/2027-01")(?=[^>]*aria-current="page")/);
  });

  it("only shows the player's own plays", async () => {
    await publishFixturePuzzle("word-guess", "2027-03-09");
    const someoneElse = await newPlayer();
    await someoneElse.saveProgress("word-guess", "2027-03-09", solvedInOne("2027-03-09"));

    const html = await (await newPlayer()).page("/archive/word-guess");

    expect(monthListText(html, "Guesswork puzzles, March 2027")).toBe("Yesterday Play");
  });

  it.each([
    ["a month before the game's first puzzle", "/archive/word-guess/2026-11"],
    ["a month after the player's today", "/archive/word-guess/2027-04"],
    ["a month that isn't a month", "/archive/word-guess/2027-13"],
    ["a path that isn't a month", "/archive/word-guess/2027-03-01"],
    ["a game that doesn't exist", "/archive/chess"],
  ])("is the site's 404 for %s", async (_, path) => {
    const response = await requestAsPlayer(path);

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("puzzles, ");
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
  // At 05:00 UTC on 31 Mar 2027 it's 31 Mar everywhere on Earth (19:00 at UTC+14); a raw +23:59 would make it 1 Apr.
  const spoofedAhead = playerCookies({ timeZone: "+23:59" });

  it("doesn't list or link a puzzle before its day, or open the next month", async () => {
    vi.setSystemTime(new Date("2027-03-31T05:00:00Z"));
    await Promise.all(["2027-03-31", "2027-04-01"].map((date) => publishFixturePuzzle("word-guess", date)));

    const thisMonth = await requestAsPlayer("/archive/word-guess", spoofedAhead);
    const nextMonth = await requestAsPlayer("/archive/word-guess/2027-04", spoofedAhead);

    const html = await thisMonth.text();
    expect(monthListText(html, "Guesswork puzzles, March 2027")).toBe("Today Play");
    expect(linksIn(html)).not.toContain("/word-guess/2027-04-01");
    expect(nextMonth.status).toBe(404);
  });
});
