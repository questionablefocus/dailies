import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { MOST_TYPED_NAME_LENGTH } from "../server/social/display-name";
import { FRIEND_CODE_ALPHABET, FRIEND_CODE_LENGTH, FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { Browser, onTheRealClock } from "./browser";
import { requestUntilRefused, visibleText } from "./support";

const realGetRandomValues = crypto.getRandomValues.bind(crypto);

beforeEach(onTheRealClock);
afterEach(() => vi.restoreAllMocks());

/** A browser signed in to its own new account, which has no name unless it's the fake's Test Person. */
async function signedIn({ asTestPerson = false } = {}): Promise<Browser> {
  const browser = new Browser();
  await browser.signIn(asTestPerson ? {} : { email: `player-${crypto.randomUUID()}@example.com` });
  return browser;
}

/** Presses "Get my friend code" with `name` in the box (the form posts to the Friends index route). */
function chooseName(browser: Browser, name: string): Promise<Response> {
  return browser.submitForm("/friends?index", { intent: "start", name });
}

/** What `/friends` shows, as text, leaving out the header (which names the account its own way). */
async function friendsPage(browser: Browser): Promise<string> {
  return mainText(await browser.page("/friends"));
}

function mainText(html: string): string {
  return visibleText(html.slice(html.indexOf("<main"), html.indexOf("</main>")));
}

/** The name and code `/friends` shows a player who has started Friends. */
async function yourProfile(browser: Browser): Promise<{ name: string; code: string } | undefined> {
  return profileIn(await friendsPage(browser));
}

/** The name and code a Friends page's text shows, if it shows them. */
function profileIn(text: string): { name: string; code: string } | undefined {
  const match = text.match(/They see you as (.+) \. (\S+) Copy/u);
  return match ? { name: match[1]!, code: match[2]! } : undefined;
}

/** The value the name step's box starts with. */
async function suggestedName(browser: Browser): Promise<string | undefined> {
  return (await browser.page("/friends")).match(/<input[^>]*id="display-name"[^>]*value="([^"]*)"/)?.[1];
}

async function storedProfiles(): Promise<number> {
  return (await env.DB.prepare("SELECT COUNT(*) AS count FROM friend_profiles").first<{ count: number }>())!.count;
}

/** Makes the next friend codes drawn at random be `codes`, in order. */
function nextFriendCodesDrawnWillBe(...codes: string[]): void {
  vi.spyOn(crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView<ArrayBuffer>>(array: T): T => {
    const code = array instanceof Uint8Array && array.length === FRIEND_CODE_LENGTH ? codes.shift() : undefined;
    if (code === undefined) return realGetRandomValues(array);
    (array as unknown as Uint8Array).set([...code].map((character) => FRIEND_CODE_ALPHABET.indexOf(character)));
    return array;
  });
}

describe("the name step", () => {
  it("suggests the first word of the account's name, and stores nothing until the player confirms it", async () => {
    const browser = await signedIn({ asTestPerson: true });

    expect(await suggestedName(browser)).toBe("Test");
    expect(await friendsPage(browser)).toContain("Choose the name your friends see Up to 20 characters.");
    expect(await friendsPage(browser)).toContain("Get my friend code");
    expect(await storedProfiles()).toBe(0);
  });

  // An account whose name is email-shaped should get a blank box too, but the fake auth service gives every account
  // signed in by email no name, and one fixed name otherwise, so no test here can sign one in.
  it("suggests nothing for an account without a name, and never shows its email", async () => {
    const browser = new Browser();
    await browser.signIn({ email: "ada@example.com" });

    expect(await suggestedName(browser)).toBe("");
    expect(await friendsPage(browser)).not.toContain("ada@example.com");
  });

  it("starts Friends with the chosen name and a new 5-character code", async () => {
    const browser = await signedIn({ asTestPerson: true });

    const response = await chooseName(browser, "Sam");
    const shown = profileIn(mainText(await response.text()));

    expect(response.status).toBe(200);
    expect(shown?.name).toBe("Sam");
    expect(shown?.code).toMatch(FRIEND_CODE_PATTERN);
    expect(await yourProfile(browser)).toEqual(shown);
  });

  it.each([
    ["  Sam   Jones ", "Sam Jones"],
    ["O'Brien-Smith", "O'Brien-Smith"],
    ["O\u2019Brien", "O'Brien"],
    ["Nguye\u0302\u0303n", "Nguy\u1EC5n"],
    ["चन्द्रों", "चन्द्रों"],
    [`x${"\u0301\u0302\u0303\u0304"}`, `x${"\u0301\u0302\u0303\u0304"}`],
    ["R2D2", "R2D2"],
    ["J.R._T", "J.R._T"],
    ["Zoë", "Zoë"],
    ["Zoe\u0308", "Zoë"],
    ["क्\u200Dष", "क्\u200Dष"],
    ["अनुष्का", "अनुष्का"],
    ["สมศักดิ์", "สมศักดิ์"],
    ["علی\u200Cرضا", "علی\u200Cرضا"],
    ["ශ්\u200Dරී", "ශ්\u200Dරී"],
    ["മോഹന്\u200D", "മോഹന്\u200D"],
    ["Ölümsüz Kahraman 1", "Ölümsüz Kahraman 1"],
  ])("accepts %j as %j", async (typed, shown) => {
    const browser = await signedIn();

    await chooseName(browser, typed);

    expect((await yourProfile(browser))?.name).toBe(shown);
  });

  it.each([
    ["sam@example.com", "A name can't have an @, so it's never an email address."],
    ["@sam", "A name can't have an @, so it's never an email address."],
    ["   ", "Choose a name."],
    ["Sam!", "Use letters, numbers, spaces and ' . - _ only."],
    ["Sam 🎉", "Use letters, numbers, spaces and ' . - _ only."],
    ["\u200DSam", "Use letters, numbers, spaces and ' . - _ only."],
    ["Sam\u200C", "Use letters, numbers, spaces and ' . - _ only."],
    ["Sam \u200C Jo", "Use letters, numbers, spaces and ' . - _ only."],
    ["\u3164", "Use letters, numbers, spaces and ' . - _ only."],
    ["\u034F\u3164", "Use letters, numbers, spaces and ' . - _ only."],
    ["1\uFE0F\u20E3", "Use letters, numbers, spaces and ' . - _ only."],
    [`x${"\u0301\u0302\u0303\u0304\u0305"}`, "Use fewer marks on each letter."],
    ["1\u20E3", "Use letters, numbers, spaces and ' . - _ only."],
    ["a\u20DD", "Use letters, numbers, spaces and ' . - _ only."],
    ["...", "Use at least one letter or number."],
    ["a".repeat(21), "Use at most 20 characters."],
    ["e\u0301".repeat(21), "Use at most 20 characters."],
  ])("refuses %j, saying why and keeping what was typed", async (typed, problem) => {
    const browser = await signedIn();

    const response = await chooseName(browser, typed);
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(mainText(html)).toContain(problem);
    expect(html).toContain(`value="${typed.replaceAll("&", "&amp;")}"`);
    expect(await storedProfiles()).toBe(0);
  });

  it("refuses a name too long to be anyone's without sending it back to the page", async () => {
    const browser = await signedIn();

    const response = await chooseName(browser, "a".repeat(MOST_TYPED_NAME_LENGTH + 1));
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(mainText(html)).toContain("Use at most 20 characters.");
    expect(html).not.toContain("a".repeat(MOST_TYPED_NAME_LENGTH));
  });
});

describe("starting Friends", () => {
  it("shows the code it starts with even when the account has used up its page loads", async () => {
    const browser = await signedIn();
    const { refusal } = await requestUntilRefused(2 * RATE_LIMITS.FRIENDS_READS_PER_ACCOUNT.limit + 1, () =>
      browser.request("/friends"),
    );

    const started = await chooseName(browser, "Sam");

    expect(refusal?.status).toBe(429);
    expect(started.status).toBe(200);
    expect(profileIn(mainText(await started.text()))?.name).toBe("Sam");
  });

  it("makes one profile from a form submitted twice at once", async () => {
    const browser = await signedIn();

    const responses = await Promise.all([chooseName(browser, "Sam"), chooseName(browser, "Alex")]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(await storedProfiles()).toBe(1);
    expect(["Sam", "Alex"]).toContain((await yourProfile(browser))?.name);
  });

  it("keeps the name and code of an account that has started already", async () => {
    const browser = await signedIn();
    await chooseName(browser, "Sam");
    const started = await yourProfile(browser);

    await chooseName(browser, "Alex");

    expect(await yourProfile(browser)).toEqual(started);
  });

  it("gives each account its own code, drawing again when the code drawn is someone else's", async () => {
    const first = await signedIn();
    nextFriendCodesDrawnWillBe("ABCDE");
    await chooseName(first, "Sam");
    const second = await signedIn();
    nextFriendCodesDrawnWillBe("ABCDE", "FGHJK");

    await chooseName(second, "Alex");

    expect((await yourProfile(first))?.code).toBe("ABCDE");
    expect((await yourProfile(second))?.code).toBe("FGHJK");
  });

  it("never gives out a code given up in the last year, but does once it's older", async () => {
    const now = Date.now();
    const daysAgo = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO retired_friend_codes VALUES ('RECNT', 'someone', ?)").bind(daysAgo(364)),
      env.DB.prepare("INSERT INTO retired_friend_codes VALUES ('LDCDE', 'someone', ?)").bind(daysAgo(366)),
    ]);
    const recent = await signedIn();
    const old = await signedIn();

    nextFriendCodesDrawnWillBe("RECNT", "MNPQR");
    await chooseName(recent, "Sam");
    nextFriendCodesDrawnWillBe("LDCDE");
    await chooseName(old, "Alex");

    expect((await yourProfile(recent))?.code).toBe("MNPQR");
    expect((await yourProfile(old))?.code).toBe("LDCDE");
  });
});
