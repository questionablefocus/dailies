import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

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

  it("/anagram is server-rendered with a practice puzzle ready to play", async () => {
    const { response, html } = await fetchPage("/anagram");

    expect(response.status).toBe(200);
    expect(html).toMatch(/<h1[^>]*>Wordsmith<\/h1>/);
    expect(html).toContain("Practice");
    expect(html).toContain("15 points to Getting going");
  });
});

describe("unknown pages", () => {
  it("respond with a 404 page", async () => {
    const { response, html } = await fetchPage("/no-such-page");

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });
});
