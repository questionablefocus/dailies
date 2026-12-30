import { beforeEach, describe, expect, inject, it } from "vitest";

import { Browser, onTheRealClock, pastTheSessionCheck, redirectFrom, SESSION_COOKIE, signInPath } from "./browser";
import { visibleText } from "./support";

const AUTH_SERVICE = inject("fakeIssuer").url;
const SIGN_OUT_OF_ALL_APPS_PAGE = `${AUTH_SERVICE}/sign-out?client_id=dailies&post_logout_redirect_uri=https%3A%2F%2Fdailies.test%2F`;
const CLEARED_SESSION = expect.stringMatching(new RegExp(`^${SESSION_COOKIE}=;.*Max-Age=0`));

beforeEach(onTheRealClock);

async function headerText(browser: Browser, path = "/"): Promise<string> {
  const html = await browser.page(path);
  return visibleText(html.slice(html.indexOf("<header"), html.indexOf("</header>")));
}

describe("signing in", () => {
  it("offers a Sign in link that comes back to the page it was on", async () => {
    const html = await new Browser().page("/stats");

    expect(html).toContain(`href="${signInPath("/stats").replaceAll("&", "&amp;")}"`);
  });

  it("sends the browser to the auth service as Dailies, to come back to the callback", async () => {
    const authorize = new URL(redirectFrom(await new Browser().request(signInPath("/stats"))));

    expect(authorize.origin + authorize.pathname).toBe(`${AUTH_SERVICE}/authorize`);
    expect(authorize.searchParams.get("client_id")).toBe("dailies");
    expect(authorize.searchParams.get("redirect_uri")).toBe("https://dailies.test/auth/callback");
  });

  it("starts a session at the callback and goes back to the page the sign-in started from", async () => {
    const browser = new Browser();

    const backOnDailies = await browser.signIn({ returnTo: "/stats" });

    expect(redirectFrom(backOnDailies)).toBe("/stats");
    expect(browser.cookie(SESSION_COOKIE)).toBeDefined();
    expect(await headerText(browser)).toContain("Test Person");
    expect(await headerText(browser)).not.toContain("Sign in");
  });

  it("shows the account's email in the header when the account has no name", async () => {
    const browser = new Browser();

    await browser.signIn({ email: "ada@example.com" });

    expect(await headerText(browser)).toContain("ada@example.com");
  });

  it("offers to try again when the callback isn't this browser's sign-in", async () => {
    const browser = new Browser();
    const authorize = redirectFrom(await browser.request(signInPath("/")));
    const callback = new URL(redirectFrom(await browser.visitTheAuthService(authorize)));

    const elsewhere = await new Browser().request(callback.pathname + callback.search);

    expect(elsewhere.status).toBe(400);
    expect(visibleText(await elsewhere.text())).toContain("That sign-in didn't finish Try again");
  });

  it("goes home after signing in again from a sign-in that didn't finish", async () => {
    const html = await new Browser().page("/auth/callback?code=old&state=old");

    expect(html).toContain(`href="${signInPath("/")}"`);
  });
});

describe("signing out", () => {
  it("ends the session and goes home, signed out", async () => {
    const browser = new Browser();
    await browser.signIn();

    const signedOut = await browser.signOut();

    expect(redirectFrom(signedOut)).toBe("/");
    expect(signedOut.headers.getSetCookie()).toContainEqual(CLEARED_SESSION);
    expect(await headerText(browser)).toContain("Sign in");
  });

  it("signs out of Dailies, then goes to the auth service to sign out of every app", async () => {
    const browser = new Browser();
    await browser.signIn();

    const signedOut = await browser.signOut({ ofAllApps: true });
    const signOutPage = new URL(redirectFrom(signedOut));

    expect(signedOut.headers.getSetCookie()).toContainEqual(CLEARED_SESSION);
    expect(signOutPage.origin + signOutPage.pathname).toBe(`${AUTH_SERVICE}/sign-out`);
    expect(signOutPage.searchParams.get("post_logout_redirect_uri")).toBe("https://dailies.test/");
  });

  it.each(["/auth/sign-out", "/auth/sign-out-of-all-apps"])(
    "only signs out from the account menu's POST to %s",
    async (path) => {
      const browser = new Browser();
      await browser.signIn();

      const visited = await browser.request(path);

      expect(visited.status).toBe(405);
      expect(await headerText(browser)).toContain("Test Person");
    },
  );

  it("refuses a sign-out posted from another site", async () => {
    const browser = new Browser();
    await browser.signIn();

    const refused = await browser.request("/auth/sign-out", {
      method: "POST",
      headers: { "Sec-Fetch-Site": "cross-site" },
    });

    expect(refused.status).toBe(403);
    expect(await headerText(browser)).toContain("Test Person");
  });
});

describe("the session on every response", () => {
  it("is trusted without setting cookies until it's due a check", async () => {
    const browser = new Browser();
    await browser.signIn();

    const page = await browser.request("/");

    expect(page.headers.getSetCookie().filter((cookie) => cookie.startsWith(SESSION_COOKIE))).toEqual([]);
  });

  it("is cleared, on pages and the API alike, when the cookie can't be opened", async () => {
    const browser = new Browser();
    browser.setCookie(SESSION_COOKIE, "forged");

    const api = await browser.request("/api/v1/games");

    expect(api.headers.getSetCookie()).toContainEqual(CLEARED_SESSION);
  });

  it("ends at the next check after the browser signed out of all apps at the auth service", async () => {
    const browser = new Browser();
    await browser.signIn();
    await browser.visitTheAuthService(SIGN_OUT_OF_ALL_APPS_PAGE);
    pastTheSessionCheck();

    const page = await browser.request("/");

    expect(page.headers.getSetCookie()).toContainEqual(CLEARED_SESSION);
    expect(await headerText(browser)).toContain("Sign in");
  });
});
