import { beforeEach, describe, expect, it } from "vitest";

import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { Browser, type FormSubmission, onTheRealClock, signInPath } from "./browser";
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

/**
 * A change on the Friends page (its forms post to its index route) that the page doesn't know, so a change the guard
 * lets through is refused by the page's action as a change it doesn't know (422).
 */
function makeAChange(browser: Browser, options?: FormSubmission): Promise<Response> {
  return browser.submitForm("/friends?index", { intent: "any-change" }, options);
}

const LET_THROUGH = 422;

/**
 * Signed-in browsers on one address, enough that none reaches its own reads limit in twice the address's limit of
 * reads shared between them.
 */
function aClassBehindOneAddress(): Promise<Browser[]> {
  const address = newClientAddress();
  const size = Math.ceil((2 * FRIENDS_READS_PER_ADDRESS.limit + 1) / (FRIENDS_READS_PER_ACCOUNT.limit - 1));
  return Promise.all(Array.from({ length: size }, () => signedIn({ address })));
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
  it("keeps Friends pages out of every cache, and out of any other page's frames", async () => {
    const response = await (await signedIn()).request("/friends");
    const inviteLink = await new Browser().request("/friends/add/ABCDE");

    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect([response, inviteLink].map((each) => each.headers.get("Content-Security-Policy"))).toEqual([
      "frame-ancestors 'none'",
      "frame-ancestors 'none'",
    ]);
  });

  it("lets a change from the site's own pages through to the page", async () => {
    const response = await makeAChange(await signedIn());

    expect(response.status).toBe(LET_THROUGH);
    expect(await mainText(response)).toBe("Friends That isn't a change Friends knows. Back to Friends");
  });

  it("refuses a change without an Origin, in the Friends page with a way back", async () => {
    const response = await makeAChange(await signedIn(), { withoutOrigin: true });

    expect(response.status).toBe(403);
    expect(await mainText(response)).toBe("Friends Changes in Friends can only be made on Dailies. Back to Friends");
  });

  it.each([
    ["another site", "https://elsewhere.example"],
    ["a page without an origin", "null"],
  ])("refuses a change sent from %s (React Router's own check)", async (_, origin) => {
    const response = await makeAChange(await signedIn(), { origin });

    expect(response.status).toBe(400);
  });

  it("counts no refused change against the limits", async () => {
    const browser = await signedIn();
    for (let attempt = 1; attempt <= FRIENDS_CHANGES_PER_ACCOUNT.limit; attempt++) {
      // oxlint-disable-next-line no-await-in-loop -- the limits are about requests one after another
      await makeAChange(browser, { withoutOrigin: true });
      // oxlint-disable-next-line no-await-in-loop -- as above
      await makeAChange(browser, { origin: "https://elsewhere.example" });
    }

    const { letThrough } = await requestUntilRefused(2 * FRIENDS_CHANGES_PER_ACCOUNT.limit + 1, () =>
      makeAChange(browser),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_CHANGES_PER_ACCOUNT.limit);
    expect(letThrough.every((status) => status === LET_THROUGH)).toBe(true);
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

  it.each([
    ["as a browser sends them", {}],
    // A browser can't send its site's Origin with this, but a script can: it must not get a change past the address.
    ["saying another site asked for them", { "Sec-Fetch-Site": "cross-site" }],
  ])("count every account's changes behind one address together, %s", async (_, headers) => {
    const address = newClientAddress();
    // Enough accounts that none reaches its own limit before the address reaches its limit.
    const browsers = await Promise.all(Array.from({ length: 5 }, () => signedIn({ address })));

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_CHANGES_PER_ADDRESS.limit + 1, (attempt) =>
      makeAChange(browsers[attempt % browsers.length]!, { headers }),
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

  it("don't count reads another site's pages ask for against the address, so they can't lock a network out", async () => {
    const classroom = await aClassBehindOneAddress();
    const fromAnotherSite = { headers: { "Sec-Fetch-Site": "cross-site" } };

    const { refusal } = await requestUntilRefused(2 * FRIENDS_READS_PER_ADDRESS.limit + 1, (attempt) =>
      classroom[attempt % classroom.length]!.request("/friends", fromAnotherSite),
    );

    expect(refusal).toBeUndefined();
  });

  it("let a class behind one address load Friends together, up to the address's limit", async () => {
    const classroom = await aClassBehindOneAddress();

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_READS_PER_ADDRESS.limit + 1, (attempt) =>
      classroom[attempt % classroom.length]!.request("/friends"),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_READS_PER_ADDRESS.limit);
    expect(refusal?.status).toBe(429);
  });

  it("count nothing for someone signed out, whose Friends page reads nothing", async () => {
    const signedOut = new Browser();

    const { refusal } = await requestUntilRefused(2 * FRIENDS_READS_PER_ADDRESS.limit + 1, () =>
      signedOut.request("/friends"),
    );

    expect(refusal).toBeUndefined();
  });
});
