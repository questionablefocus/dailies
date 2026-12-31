import { beforeEach, describe, expect, it } from "vitest";

import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { Browser, onTheRealClock, signInPath } from "./browser";
import { newClientAddress, requestUntilRefused, visibleText } from "./support";

const {
  FRIENDS_CHANGES_PER_ACCOUNT,
  FRIENDS_CHANGES_PER_ADDRESS,
  FRIENDS_READS_PER_ACCOUNT,
  FRIENDS_READS_PER_ADDRESS,
} = RATE_LIMITS;

beforeEach(onTheRealClock);

/** A browser signed in to its own new account. */
async function signedIn({ address = newClientAddress() } = {}): Promise<Browser> {
  const browser = new Browser({ address });
  await browser.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
  return browser;
}

/** Any change on the Friends page (its form posts to its index route): the guard runs before any action. */
function makeAChange(browser: Browser, options?: { origin?: string | null }): Promise<Response> {
  return browser.submitForm("/friends?index", { intent: "any-change" }, options);
}

/** What a page shows, as text, leaving out the header. */
async function mainText(response: Response): Promise<string> {
  const html = await response.text();
  return visibleText(html.slice(html.indexOf("<main"), html.indexOf("</main>")));
}

describe("Friends, signed out", () => {
  it("says what Friends is and offers to sign in, coming back to Friends", async () => {
    const response = await new Browser().request("/friends");
    const html = await response.clone().text();

    expect(await mainText(response)).toContain("Follow your friends and see how you compare on each day's puzzles.");
    expect(html).toContain(`href="${signInPath("/friends").replaceAll("&", "&amp;")}"`);
  });
});

describe("the guard on every Friends page", () => {
  it("keeps Friends pages out of every cache", async () => {
    const response = await (await signedIn()).request("/friends");

    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it.each([
    ["another site", "https://elsewhere.example"],
    ["a page without an origin", "null"],
    ["a request without an Origin", null],
  ])("refuses a change sent from %s", async (_, origin) => {
    const response = await makeAChange(await signedIn(), { origin });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
  });

  it("refuses a change from someone signed out, in the Friends page with a way back", async () => {
    const response = await makeAChange(new Browser());

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await mainText(response)).toBe("Friends Sign in to make changes in Friends. Back to Friends");
  });
});

describe("Friends rate limits", () => {
  it("refuse an account's changes past its limit a minute, in the Friends page with a way back", async () => {
    const browser = await signedIn();

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_CHANGES_PER_ACCOUNT.limit + 1, () =>
      makeAChange(browser),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_CHANGES_PER_ACCOUNT.limit);
    expect(refusal?.status).toBe(429);
    expect(refusal?.headers.get("Retry-After")).toBe("60");
    expect(refusal?.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await mainText(refusal!)).toBe("Friends Too many changes. Try again in a minute. Back to Friends");
  });

  it("count every account behind one address together", async () => {
    const address = newClientAddress();
    // Enough accounts that none reaches its own limit before the address reaches its limit.
    const browsers = await Promise.all(Array.from({ length: 5 }, () => signedIn({ address })));

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_CHANGES_PER_ADDRESS.limit + 1, (attempt) =>
      makeAChange(browsers[attempt % browsers.length]!),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_CHANGES_PER_ADDRESS.limit);
    expect(refusal?.status).toBe(429);
  });

  it("refuse an account's page loads past its limit a minute with a short page", async () => {
    const browser = await signedIn();

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_READS_PER_ACCOUNT.limit + 1, () =>
      browser.request("/friends"),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_READS_PER_ACCOUNT.limit);
    expect(refusal?.headers.get("Retry-After")).toBe("60");
    expect(await mainText(refusal!)).toBe("Friends Too many requests. Try again in a minute. Back to Friends");
  });

  it("let a class behind one address load Friends together, up to the address's limit", async () => {
    const classroom = new Browser();

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_READS_PER_ADDRESS.limit + 1, () =>
      classroom.request("/friends"),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_READS_PER_ADDRESS.limit);
    expect(refusal?.status).toBe(429);
  });
});
