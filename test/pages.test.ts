import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { gameBySlug, games } from "../games/catalog";
import { storePlaySavedWithBankedTries } from "./legacy-plays";
import {
  daysFromToday,
  fixtureSudokuPuzzleOn,
  fixtureTargetPuzzleOn,
  newPlayer,
  playerCookies,
  playerIdFrom,
  publishFixturePuzzle,
  requestAsPlayer,
  visibleText,
} from "./support";

async function fetchPage(path: string) {
  const response = await exports.default.fetch(`https://dailies.test${path}`);
  return { response, html: await response.text() };
}

const today = () => daysFromToday(0);

/** A page's document title, as the browser shows it. */
function titleOf(html: string): string | undefined {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  return title === undefined ? undefined : visibleText(title);
}

/** The HTML inside a page's one level-1 heading. */
function headingHtmlOf(html: string): string {
  return html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1] ?? "";
}

/** A page's Open Graph and Twitter card tags, by property or name. */
function linkPreviewTags(html: string): Record<string, string> {
  const tags = html.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)"/g);
  return Object.fromEntries([...tags].map(([, key, content]) => [key!, content!.replaceAll("&#x27;", "'")]));
}

async function pageFor(path: string, cookies?: Record<string, string>) {
  const response = await requestAsPlayer(path, cookies);
  return { response, html: await response.text() };
}

describe.each(games.map((game) => [game.name, game.slug] as const))("%s pages", (name, game) => {
  it(`/${game} shows today's puzzle with its date but not its number, for this player only`, async () => {
    await publishFixturePuzzle(game, today());

    const { response, html } = await pageFor(`/${game}`);

    expect(response.status).toBe(200);
    expect(titleOf(html)).toBe(`${name} · 10 Mar | Dailies`);
    const heading = headingHtmlOf(html);
    expect(visibleText(heading)).toBe(`${name} · 10 Mar`);
    expect(heading, "the game's icon, hidden from screen readers").toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html, "no site footer").not.toContain("<footer");
    expect(playerIdFrom(response), "a new player is given an identity").toBeDefined();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it(`/${game}/:date shows the puzzle for that date while it is free to play`, async () => {
    await publishFixturePuzzle(game, daysFromToday(-6));

    const { response, html } = await pageFor(`/${game}/${daysFromToday(-6)}`);

    expect(response.status).toBe(200);
    expect(titleOf(html)).toBe(`${name} · 4 Mar | Dailies`);
  });

  it("links to the game's archive for the puzzle's month", async () => {
    await publishFixturePuzzle(game, "2027-02-27");

    const { html } = await pageFor(`/${game}/2027-02-27`);

    expect(html).toMatch(new RegExp(`<a[^>]*href="/archive/${game}/2027-02"[^>]*>More ${name} puzzles</a>`));
  });

  it("says today's puzzle isn't out yet when none has been published", async () => {
    const { response, html } = await pageFor(`/${game}`);

    expect(response.status).toBe(404);
    expect(html).toContain(`Today&#x27;s ${name} isn&#x27;t out yet`);
  });

  it("says a future puzzle isn't out yet, even when it has been published", async () => {
    await publishFixturePuzzle(game, daysFromToday(1));

    const { response, html } = await pageFor(`/${game}/${daysFromToday(1)}`);

    expect(response.status).toBe(404);
    expect(html).toContain("This puzzle isn&#x27;t out yet");
  });

  it("doesn't link to today's puzzle from today's own date page", async () => {
    const { html } = await pageFor(`/${game}/${today()}`);

    expect(html).toContain(`Today&#x27;s ${name} isn&#x27;t out yet`);
    expect(html).not.toMatch(new RegExp(`<a[^>]*href="/${game}"`));
  });

  it("links to today's puzzle from a puzzle that isn't out yet", async () => {
    const { html } = await pageFor(`/${game}/${daysFromToday(1)}`);

    expect(html).toMatch(new RegExp(`<a[^>]*href="/${game}"[^>]*>Play today&#x27;s ${name}</a>`));
  });

  it("unfurls in chat apps as the game and date, with its tagline and link, and nothing about the play", async () => {
    await publishFixturePuzzle(game, daysFromToday(-1));
    const { tagline } = gameBySlug[game];

    const { html } = await pageFor(`/${game}/${daysFromToday(-1)}`);

    expect(linkPreviewTags(html)).toEqual({
      "og:site_name": "Dailies",
      "og:type": "website",
      "og:title": `${name} · 9 Mar`,
      "og:description": `${tagline} A new puzzle every day, free.`,
      "og:url": `https://dailies.test/${game}/${daysFromToday(-1)}`,
      "twitter:card": "summary",
      "twitter:title": `${name} · 9 Mar`,
      "twitter:description": `${tagline} A new puzzle every day, free.`,
    });
  });

  it("unfurls today's page as just the game, linking to today's page rather than the day's puzzle", async () => {
    await publishFixturePuzzle(game, today());

    const { html } = await pageFor(`/${game}`);

    const tags = linkPreviewTags(html);
    expect(tags["og:title"]).toBe(name);
    expect(tags["twitter:title"]).toBe(name);
    expect(tags["og:url"]).toBe(`https://dailies.test/${game}`);
  });

  it("unfurls today's puzzle by its date when opened at its dated link", async () => {
    await publishFixturePuzzle(game, today());

    const { html } = await pageFor(`/${game}/${today()}`);

    const tags = linkPreviewTags(html);
    expect(tags["og:title"]).toBe(`${name} · 10 Mar`);
    expect(tags["og:url"]).toBe(`https://dailies.test/${game}/${today()}`);
  });

  it("unfurls a shared link to a puzzle that has left the free week like any other, with its link", async () => {
    await publishFixturePuzzle(game, daysFromToday(-7));

    const { html } = await pageFor(`/${game}/${daysFromToday(-7)}`);

    expect(linkPreviewTags(html)["og:title"]).toBe(`${name} · 3 Mar`);
    expect(linkPreviewTags(html)["og:url"]).toBe(`https://dailies.test/${game}/${daysFromToday(-7)}`);
  });

  it(`/${game.toUpperCase()} is the same page: game paths are case-insensitive`, async () => {
    await publishFixturePuzzle(game, today());

    const { response, html } = await pageFor(`/${game.toUpperCase()}`);

    expect(response.status).toBe(200);
    expect(titleOf(html)).toBe(`${name} · 10 Mar | Dailies`);
  });

  it("responds with the site's 404 page for a date that isn't a date", async () => {
    const { response, html } = await pageFor(`/${game}/not-a-date`);

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });

  it("shows the site's error page, not a friendly puzzle page, when the stored puzzle is broken", async () => {
    await env.DB.prepare(
      "INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at, repeat_key) VALUES ('broken', ?, ?, 73, '{}', 'test', '', 'broken')",
    )
      .bind(game, today())
      .run();

    const { response, html } = await pageFor(`/${game}`);

    expect(response.status).toBe(500);
    expect(html).toContain("Something went wrong");
  });
});

describe("the Guesswork page", () => {
  it("starts with an empty board", async () => {
    await publishFixturePuzzle("word-guess", today());

    const { html } = await pageFor("/word-guess");

    expect(html.match(/aria-label="empty"/g)).toHaveLength(30);
  });

  it("shows a returning player the guesses they already made", async () => {
    await publishFixturePuzzle("word-guess", today());
    const player = await newPlayer();
    await player.saveProgress("word-guess", today(), { guesses: ["slate", "crane"] });

    const html = await player.page("/word-guess");

    expect(html).toContain('aria-label="Guess 1"');
    expect(html).toContain('aria-label="S, not in the word"');
    expect(html).toContain('aria-label="C, correct"');
    expect(html).toContain("Solved in 2 guesses");
  });
});

describe("the Wordsmith page", () => {
  it("starts with no words found, ready to play", async () => {
    await publishFixturePuzzle("anagram", today());

    const { html } = await pageFor("/anagram");

    expect(html).toContain("2 points to Getting going");
  });

  it("shows a returning player the words they already found", async () => {
    await publishFixturePuzzle("anagram", today());
    const player = await newPlayer();
    await player.saveProgress("anagram", today(), { foundWords: ["central", "acre"] });

    const html = await player.page("/anagram");

    expect(visibleText(html)).toContain("You have found 2 words");
    expect(visibleText(html)).toContain("Score 15");
  });
});

/** How a key of the page's data appears in its HTML: streamed inside a script as a JSON string, so quotes are escaped. */
function dataKey(key: string): string {
  return `\\"${key}\\"`;
}

describe("the Target page", () => {
  it("gives the browser the numbers, target and par, but never the solution or its steps", async () => {
    await publishFixturePuzzle("target", today());
    const { target, par, solution } = fixtureTargetPuzzleOn(today());

    const { html } = await pageFor("/target");
    const streamedData = [...html.matchAll(/streamController\.enqueue\((.*?)\);/g)].map(([, arg]) => arg!).join("\n");

    expect(visibleText(html)).toContain(`Make ${target} Par ${par}`);
    expect(streamedData).toContain(dataKey("numbers"));
    expect(streamedData).toContain(dataKey("par"));
    expect(streamedData).toContain(String(target));
    expect(streamedData).not.toContain(dataKey("solution"));
    expect(streamedData).not.toContain(dataKey("operator"));
    expect(streamedData).not.toContain(dataKey("left"));
    expect(streamedData).not.toContain(dataKey("right"));
    for (const step of solution) {
      expect(streamedData).not.toContain(dataKey(step.operator));
    }
  });

  it("opens plays saved with banked tries: solved with the try that made the target, or not solved yet", async () => {
    await publishFixturePuzzle("target", today());
    const solver = await newPlayer();
    const banker = await newPlayer();
    await storePlaySavedWithBankedTries(solver.playerId, "solvedInTwoTries");
    await storePlaySavedWithBankedTries(banker.playerId, "bankedTwoTries");

    const solverPage = await pageFor("/target", playerCookies({ playerId: solver.playerId }));
    const bankerPage = await pageFor("/target", playerCookies({ playerId: banker.playerId }));

    expect(solverPage.response.status).toBe(200);
    expect(visibleText(solverPage.html)).toContain(
      "Solved! With 4 numbers: par is 3. 100 × 8 = 800 5 − 2 = 3 800 + 3 = 803",
    );
    expect(bankerPage.response.status).toBe(200);
    expect(bankerPage.html).not.toContain('aria-label="Result"');
    expect(bankerPage.html).toContain('aria-label="Numbers"');
  });
});

describe("the Sudoku page", () => {
  it("gives the browser the givens and difficulty, but never the solution", async () => {
    await publishFixturePuzzle("sudoku", today());
    const { givens, solution } = fixtureSudokuPuzzleOn(today());

    const { html } = await pageFor("/sudoku");

    expect(html).toContain(givens);
    expect(html).toContain(dataKey("difficulty"));
    expect(html).not.toContain(dataKey("solution"));
    expect(html).not.toContain(solution);
  });
});

describe("unknown pages", () => {
  it.each(["/no-such-page", `/no-such-game/${today()}`])(
    "%s responds with the site's 404 page, without giving the visitor an identity",
    async (path) => {
      const { response, html } = await fetchPage(path);

      expect(response.status).toBe(404);
      expect(html).toContain("Page not found");
      expect(playerIdFrom(response)).toBeUndefined();
    },
  );
});
