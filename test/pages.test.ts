import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { daysFromToday, playerIdFrom, publishFixturePuzzle, requestAsPlayer } from "./support";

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
    expect(html).toMatch(/<a[^>]*href="\/anagram"[^>]*>.*Wordsmith.*Make as many words/s);
  });
});

const today = () => daysFromToday(0);

async function pageFor(path: string, cookies?: Record<string, string>) {
  const response = await requestAsPlayer(path, cookies);
  return { response, html: await response.text() };
}

async function returningPlayerWho(game: "anagram" | "word-guess", progress: unknown) {
  const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
  const cookies = { dailies_player: playerId, dailies_tz: "UTC" };
  await requestAsPlayer(`/api/v1/games/${game}/puzzles/${today()}/play`, cookies, {
    method: "PUT",
    body: JSON.stringify({ progress, localDate: today() }),
  });
  return cookies;
}

const returningPlayerWhoFound = (foundWords: string[]) => returningPlayerWho("anagram", { foundWords });

describe("Guesswork pages", () => {
  it("/word-guess shows today's puzzle with its number and date, and an empty board", async () => {
    await publishFixturePuzzle("word-guess", today());

    const { response, html } = await pageFor("/word-guess");

    expect(response.status).toBe(200);
    expect(html).toContain("<title>Guesswork #73 | Dailies</title>");
    expect(html).toMatch(/<h1[^>]*>Guesswork <span[^>]*>#73 · 10 Mar<\/span><\/h1>/);
    expect(html.match(/aria-label="empty"/g)).toHaveLength(30);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("/word-guess shows a returning player the guesses they already made", async () => {
    await publishFixturePuzzle("word-guess", today());
    const cookies = await returningPlayerWho("word-guess", { guesses: ["slate", "crane"] });

    const { response, html } = await pageFor("/word-guess", cookies);

    expect(response.status).toBe(200);
    expect(html).toContain('aria-label="Guess 1"');
    expect(html).toContain('aria-label="S, not in the word"');
    expect(html).toContain('aria-label="C, correct"');
    expect(html).toContain("Solved in 2 guesses");
  });

  it("/word-guess/:date shows the puzzle for that date while it is free to play", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(-6));

    const { response, html } = await pageFor(`/word-guess/${daysFromToday(-6)}`);

    expect(response.status).toBe(200);
    expect(html).toContain("#67 · 4 Mar");
  });

  it("says the archive is coming soon for a puzzle older than the free week", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(-7));

    const { response, html } = await pageFor(`/word-guess/${daysFromToday(-7)}`);

    expect(response.status).toBe(403);
    expect(html).toContain("Archive coming soon");
  });

  it("says today's puzzle isn't out yet when none has been published", async () => {
    const { response, html } = await pageFor("/word-guess");

    expect(response.status).toBe(404);
    expect(html).toContain("Today&#x27;s Guesswork isn&#x27;t out yet");
  });

  it("responds with the site's 404 page for a date that isn't a date", async () => {
    const { response, html } = await pageFor("/word-guess/not-a-date");

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });
});

describe("Wordsmith pages", () => {
  it("/anagram shows today's puzzle with its number and date, ready to play", async () => {
    await publishFixturePuzzle("anagram", today());

    const { response, html } = await pageFor("/anagram");

    expect(response.status).toBe(200);
    expect(html).toContain("<title>Wordsmith #73 | Dailies</title>");
    expect(html).toMatch(/<h1[^>]*>Wordsmith <span[^>]*>#73 · 10 Mar<\/span><\/h1>/);
    expect(html).toContain("2 points to Getting going");
    expect(playerIdFrom(response), "a new player is given an identity").toBeDefined();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("/anagram shows a returning player the words they already found", async () => {
    await publishFixturePuzzle("anagram", today());
    const cookies = await returningPlayerWhoFound(["central", "acre"]);

    const { response, html } = await pageFor("/anagram", cookies);

    expect(response.status).toBe(200);
    expect(html).toContain("You have found 2 words");
    expect(html).toMatch(/Score <span[^>]*>15<\/span>/);
  });

  it("/anagram/:date shows the puzzle for that date while it is free to play", async () => {
    await publishFixturePuzzle("anagram", daysFromToday(-6));

    const { response, html } = await pageFor(`/anagram/${daysFromToday(-6)}`);

    expect(response.status).toBe(200);
    expect(html).toContain("#67 · 4 Mar");
  });

  it("says the archive is coming soon for a puzzle older than the free week", async () => {
    await publishFixturePuzzle("anagram", daysFromToday(-7));

    const { response, html } = await pageFor(`/anagram/${daysFromToday(-7)}`);

    expect(response.status).toBe(403);
    expect(html).toContain("Archive coming soon");
  });

  it("says today's puzzle isn't out yet when none has been published", async () => {
    const { response, html } = await pageFor("/anagram");

    expect(response.status).toBe(404);
    expect(html).toContain("Today&#x27;s Wordsmith isn&#x27;t out yet");
  });

  it("says a future puzzle isn't out yet, even when it has been published", async () => {
    await publishFixturePuzzle("anagram", daysFromToday(1));

    const { response, html } = await pageFor(`/anagram/${daysFromToday(1)}`);

    expect(response.status).toBe(404);
    expect(html).toContain("This puzzle isn&#x27;t out yet");
  });

  it("doesn't link to today's puzzle from today's own date page", async () => {
    const { html } = await pageFor(`/anagram/${today()}`);

    expect(html).toContain("Today&#x27;s Wordsmith isn&#x27;t out yet");
    expect(html).not.toMatch(/<a[^>]*href="\/anagram"/);
  });

  it("links to today's puzzle from a puzzle that isn't out yet", async () => {
    const { html } = await pageFor(`/anagram/${daysFromToday(1)}`);

    expect(html).toMatch(/<a[^>]*href="\/anagram"[^>]*>Today&#x27;s Wordsmith<\/a>/);
  });

  it("responds with the site's 404 page for a date that isn't a date", async () => {
    const { response, html } = await pageFor("/anagram/not-a-date");

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });

  it("shows the site's error page, not a friendly puzzle page, when the stored puzzle is broken", async () => {
    await env.DB.prepare(
      "INSERT INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at) VALUES ('broken', 'anagram', ?, 73, '{}', 'test', '')",
    )
      .bind(today())
      .run();

    const { response, html } = await pageFor("/anagram");

    expect(response.status).toBe(500);
    expect(html).toContain("Something went wrong");
  });
});

describe("unknown pages", () => {
  it("respond with a 404 page", async () => {
    const { response, html } = await fetchPage("/no-such-page");

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });
});
