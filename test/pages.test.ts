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
  it.each([
    ["/word-guess", "Guesswork"],
    ["/anagram", "Wordsmith"],
  ])("%s says the game is coming soon", async (path, name) => {
    const { response, html } = await fetchPage(path);

    expect(response.status).toBe(200);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${name}</h1>`));
    expect(html).toContain("Coming soon.");
  });
});

describe("unknown pages", () => {
  it("respond with a 404 page", async () => {
    const { response, html } = await fetchPage("/no-such-page");

    expect(response.status).toBe(404);
    expect(html).toContain("Page not found");
  });
});
