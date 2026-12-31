import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { Browser, onTheRealClock } from "./browser";
import { visibleText } from "./support";

const NOBODY_WITH_THAT_CODE = "Couldn't follow anyone with that code. Check it with your friend.";
const AT_THE_CAP = "You follow 100 people, the most you can. Unfollow someone to add another.";

beforeEach(onTheRealClock);

/** Someone signed in to their own account who has started Friends as `name`, with the code their page shows. */
async function inFriendsAs(name: string) {
  const browser = new Browser();
  await browser.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
  const started = mainText(await (await browser.submitForm("/friends?index", { intent: "start", name })).text());
  const code = started.match(/They see you as .+? \. ([A-Z0-9]{5}) Copy/u)?.[1];
  if (!code) throw new Error(`${name} has no code: ${started}`);
  const row = await env.DB.prepare("SELECT account_id, public_id FROM friend_profiles WHERE friend_code = ?")
    .bind(code)
    .first<{ account_id: string; public_id: string }>();
  return {
    browser,
    code,
    accountId: row!.account_id,
    publicId: row!.public_id,
    follow: (typedCode: string) => browser.submitForm("/friends?index", { intent: "follow", code: typedCode }),
    unfollow: (publicId: string) => browser.submitForm("/friends/following", { intent: "unfollow", person: publicId }),
    following: async () => mainText(await browser.page("/friends/following")),
  };
}

function mainText(html: string): string {
  return visibleText(html.slice(html.indexOf("<main"), html.indexOf("</main>")));
}

async function answerTo(response: Response): Promise<string> {
  return mainText(await response.text());
}

/** Stores follows straight into D1, to reach a cap without hundreds of accounts. */
async function storeFollows(follows: { follower: string; followed: string }[]) {
  await env.DB.batch(
    follows.map(({ follower, followed }) =>
      env.DB.prepare("INSERT INTO follows VALUES (?, ?, ?)").bind(follower, followed, new Date().toISOString()),
    ),
  );
}

describe("following by code", () => {
  it("follows the person with the code, says so and counts them on Friends", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");

    const response = await alex.follow(sam.code);

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("You're following Sam. Following · 1");
    expect(await alex.following()).toContain("Sam Unfollow");
  });

  it("reads a code typed in lower case, with spaces and dashes", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");

    const typed = `${sam.code.slice(0, 2).toLowerCase()} - ${sam.code.slice(2).toLowerCase()}`;

    expect(await answerTo(await alex.follow(typed))).toContain("You're following Sam.");
  });

  it("says when you already follow them, and follows once", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);

    const again = await answerTo(await alex.follow(sam.code));

    expect(again).toContain("You already follow Sam. Following · 1");
  });

  it("answers your own code without following yourself", async () => {
    const sam = await inFriendsAs("Sam");

    const answer = await answerTo(await sam.follow(sam.code));

    expect(answer).toContain("That's your code. Share it so friends can follow you. Following · 0");
  });

  it.each([["ZZ!2Z"], ["ABC"]])("refuses %j as no code anyone has", async (typed) => {
    const alex = await inFriendsAs("Alex");

    const response = await alex.follow(typed);

    expect(response.status).toBe(400);
    expect(await answerTo(response)).toContain(NOBODY_WITH_THAT_CODE);
  });

  it("answers a code whose owner has 500 followers as it answers a code nobody has", async () => {
    const sam = await inFriendsAs("Sam");
    await storeFollows(
      Array.from({ length: 500 }, (_, index) => ({ follower: `fan-${index}`, followed: sam.accountId })),
    );
    const alex = await inFriendsAs("Alex");

    const full = await answerTo(await alex.follow(sam.code));
    const unknown = await answerTo(await alex.follow("ZZZZZ"));

    expect(full).toContain(`${NOBODY_WITH_THAT_CODE} Following · 0`);
    expect(unknown).toContain(`${NOBODY_WITH_THAT_CODE} Following · 0`);
  });

  it("answers someone following 100 people the same, whatever the code, before looking it up", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await storeFollows(
      Array.from({ length: 100 }, (_, index) => ({ follower: alex.accountId, followed: `idol-${index}` })),
    );

    const withSamsCode = await answerTo(await alex.follow(sam.code));
    const withNobodysCode = await answerTo(await alex.follow("ZZZZZ"));

    expect(withSamsCode).toContain(`${AT_THE_CAP} Following · 100`);
    expect(withNobodysCode).toContain(`${AT_THE_CAP} Following · 100`);
  });
});

describe("the people you follow", () => {
  it("lists them by name, and Unfollow stops following one", async () => {
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);
    await alex.follow(bea.code);

    const before = await alex.following();
    const response = await alex.unfollow(sam.publicId);

    expect(before).toContain("Bea Unfollow Sam Unfollow");
    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("You no longer follow Sam. Bea Unfollow");
    expect(await alex.following()).not.toContain("Sam");
  });

  it("answers an ID you don't follow as one nobody has", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");

    const notFollowed = await alex.unfollow(sam.publicId);
    const nobodys = await alex.unfollow("NOBODYHASTHISID0");

    expect(notFollowed.status).toBe(404);
    expect(await answerTo(notFollowed)).toBe("Friends That person isn't in your list. Back to Friends");
    expect(nobodys.status).toBe(404);
  });

  it("are only ever your own: no page lists another account's follows", async () => {
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    const alex = await inFriendsAs("Alex");
    await sam.follow(bea.code);

    const alexsList = await alex.following();
    const askingForSams = mainText(await alex.browser.page(`/friends/following?account=${sam.accountId}`));

    expect(alexsList).toContain("You don't follow anyone yet.");
    expect(askingForSams).toBe(alexsList);
  });
});
