import { exports } from "cloudflare:workers";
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

describe("game pages", () => {
  it("/word-guess is server-rendered with an empty practice board", async () => {
    const { response, html } = await fetchPage("/word-guess");

    expect(response.status).toBe(200);
    expect(html).toMatch(/<h1[^>]*>Guesswork<\/h1>/);
    expect(html).toContain("Practice");
    expect(html.match(/aria-label="empty"/g)).toHaveLength(30);
  });
});

const today = () => daysFromToday(0);

async function pageFor(path: string, cookies?: Record<string, string>) {
  const response = await requestAsPlayer(path, cookies);
  return { response, html: await response.text() };
}

async function returningPlayerWhoFound(foundWords: string[]) {
  const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
  const cookies = { dailies_player: playerId, dailies_tz: "UTC" };
  await requestAsPlayer(`/api/v1/games/anagram/puzzles/${today()}/play`, cookies, {
    method: "PUT",
    body: JSON.stringify({ progress: { foundWords }, localDate: today() }),
  });
  return cookies;
}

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

  it("responds with a 404 page for a date that isn't a date", async () => {
    const { response, html } = await pageFor("/anagram/not-a-date");

    expect(response.status).toBe(404);
    expect(html).toContain("Puzzle not found");
  });
});

describe("unknown pages", () => {
  it("respond with a 404 page", async () => {
    const { response, html } = await fetchPage("/no-such-page");

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });
});
