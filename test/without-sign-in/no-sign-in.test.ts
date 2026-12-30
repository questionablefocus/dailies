import { describe, expect, it } from "vitest";

import { Browser, signInPath } from "../browser";

describe("Dailies where signing in isn't set up, as in production until it goes live", () => {
  it.each(["/", "/stats", "/word-guess"])("shows nothing about signing in on %s", async (path) => {
    const page = await new Browser().request(path);
    const html = await page.text();

    expect(html).not.toContain("Sign in");
    expect(html).not.toContain("/auth/");
  });

  it("answers the sign-in routes as unavailable", async () => {
    const browser = new Browser();

    const responses = await Promise.all([
      browser.request(signInPath("/")),
      browser.request("/auth/callback?code=x&state=y"),
      browser.signOut(),
      browser.signOut({ ofAllApps: true }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([503, 503, 503, 503]);
  });
});
