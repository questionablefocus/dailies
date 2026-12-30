import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { gameBySlug, type GameSlug, games } from "../games/catalog";
import { storePlaySavedWithBankedTries } from "./stored-target-plays";
import {
  daysFromToday,
  fixtureSudokuPuzzleOn,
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

describe("home page", () => {
  it("is server-rendered with the site name and a card linking to each game", async () => {
    const { response, html } = await fetchPage("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("<title>Dailies: free daily word puzzles</title>");
    expect(html).toMatch(/<a[^>]*href="\/word-guess"[^>]*>.*Guesswork.*Find the hidden five-letter word/s);
    expect(html).toMatch(/<a[^>]*href="\/anagram"[^>]*>.*Wordsmith.*Find seven goal words/s);
  });
});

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

async function returningPlayerWith(game: GameSlug, progress: unknown) {
  const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
  const cookies = playerCookies({ playerId });
  await requestAsPlayer(`/api/v1/games/${game}/puzzles/${today()}/play`, cookies, {
    method: "PUT",
    body: JSON.stringify({ progress, localDate: today() }),
  });
  return cookies;
}

describe.each(games.map((game) => [game.name, game.slug] as const))("%s pages", (name, game) => {
  it(`/${game} shows today's puzzle with its date but not its number, for this player only`, async () => {
    await publishFixturePuzzle(game, today());

    const { response, html } = await pageFor(`/${game}`);

    expect(response.status).toBe(200);
    expect(titleOf(html)).toBe(`${name} · 10 Mar | Dailies`);
    const heading = headingHtmlOf(html);
    expect(visibleText(heading)).toBe(`${name} · 10 Mar`);
    expect(heading, "the game's icon, hidden from screen readers").toMatch(
      new RegExp(`<svg[^>]*aria-hidden="true"[^>]*data-game-icon="${game}"`),
    );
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

  it("says the archive is coming soon for a puzzle older than the free week", async () => {
    await publishFixturePuzzle(game, daysFromToday(-7));

    const { response, html } = await pageFor(`/${game}/${daysFromToday(-7)}`);

    expect(response.status).toBe(403);
    expect(html).toContain("Archive coming soon");
    expect(titleOf(html)).toBe(`${name} · 3 Mar | Dailies`);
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

  it("links to today's puzzle from a puzzle older than the free week, which a shared link may be", async () => {
    await publishFixturePuzzle(game, daysFromToday(-7));

    const { html } = await pageFor(`/${game}/${daysFromToday(-7)}`);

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

  it("still unfurls by the date in a shared link once the puzzle has left the free week", async () => {
    await publishFixturePuzzle(game, daysFromToday(-7));

    const { html } = await pageFor(`/${game}/${daysFromToday(-7)}`);

    expect(linkPreviewTags(html)["og:title"]).toBe(`${name} · 3 Mar`);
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
    const cookies = await returningPlayerWith("word-guess", { guesses: ["slate", "crane"] });

    const { html } = await pageFor("/word-guess", cookies);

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
    const cookies = await returningPlayerWith("anagram", { foundWords: ["central", "acre"] });

    const { html } = await pageFor("/anagram", cookies);

    expect(html).toContain("You have found 2 words");
    expect(html).toMatch(/Score <span[^>]*>15<\/span>/);
  });
});

/** How a key of the page's data appears in its HTML: streamed inside a script as a JSON string, so quotes are escaped. */
function dataKey(key: string): string {
  return `\\"${key}\\"`;
}

describe("the Target page", () => {
  it("gives the browser the numbers, target and par, but never the solution", async () => {
    await publishFixturePuzzle("target", today());

    const { html } = await pageFor("/target");

    expect(html).toContain(dataKey("numbers"));
    expect(html).toContain(dataKey("par"));
    expect(html).not.toContain(dataKey("solution"));
  });

  it("opens plays saved with banked tries: solved with the try that made the target, or not solved yet", async () => {
    await publishFixturePuzzle("target", today());
    const solverId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
    const bankerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
    await storePlaySavedWithBankedTries(solverId, "solvedInTwoTries");
    await storePlaySavedWithBankedTries(bankerId, "bankedTwoTries");

    const solver = await pageFor("/target", playerCookies({ playerId: solverId }));
    const banker = await pageFor("/target", playerCookies({ playerId: bankerId }));

    expect(solver.response.status).toBe(200);
    expect(visibleText(solver.html)).toContain(
      "Solved! With 4 numbers: par is 3. 100 × 8 = 800 5 − 2 = 3 800 + 3 = 803",
    );
    expect(banker.response.status).toBe(200);
    expect(banker.html).not.toContain('aria-label="Result"');
    expect(banker.html).toContain('aria-label="Numbers"');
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
