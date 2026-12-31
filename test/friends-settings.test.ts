import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFollowRepository } from "../server/social/follow-repository";
import { Browser, onTheRealClock } from "./browser";
import { answerTo, inFriendsAs, mainText, nextFriendCodesDrawnWillBe } from "./friends";

const NOBODY_WITH_THAT_CODE = "Couldn't follow anyone with that code. Check it with your friend.";
const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(onTheRealClock);
afterEach(() => vi.restoreAllMocks());

/** The code the settings page shows. */
function codeIn(settings: string): string | undefined {
  return settings.match(/Your friend code ([A-Z0-9]{5}) /)?.[1];
}

describe("renaming", () => {
  it("changes the name the people who follow you see, at once", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);

    const response = await sam.rename("Samuel");

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("Friends see you as Samuel now.");
    expect(await alex.following()).toContain("Samuel Unfollow");
  });

  it("refuses a name that breaks the rules, keeping what was typed", async () => {
    const sam = await inFriendsAs("Sam");

    const response = await sam.rename("sam@example.com");
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(mainText(html)).toContain("A name can't have an @, so it's never an email address.");
    expect(html).toContain('value="sam@example.com"');
    expect(await sam.settings()).toContain("The name your friends see");
  });
});

describe("New code", () => {
  it("gives a new code, retires the old one and keeps everyone who follows you", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);
    const bea = await inFriendsAs("Bea");

    const response = await sam.newCode();
    const newCode = codeIn(await answerTo(response));

    expect(response.status).toBe(200);
    expect(newCode).toMatch(/^[A-Z0-9]{5}$/);
    expect(newCode).not.toBe(sam.code);
    expect(await answerTo(await bea.follow(sam.code))).toContain(NOBODY_WITH_THAT_CODE);
    expect(await answerTo(await bea.follow(newCode!))).toContain("You're following Sam.");
    expect(await alex.following()).toContain("Sam Unfollow");
  });

  it("is refused a second time within the hour", async () => {
    const sam = await inFriendsAs("Sam");
    await sam.newCode();

    const again = await sam.newCode();

    expect(again.status).toBe(400);
    expect(await answerTo(again)).toContain("You can get a new code once an hour. Try again later.");
  });

  it("never gives anyone a code given up within the year", async () => {
    const sam = await inFriendsAs("Sam");
    await sam.newCode();
    const bea = new Browser();
    await bea.signIn({ email: `player-${crypto.randomUUID()}@example.com` });

    nextFriendCodesDrawnWillBe(sam.code, "MNPQR");
    await bea.submitForm("/friends?index", { intent: "start", name: "Bea" });

    expect(mainText(await bea.page("/friends"))).toContain("MNPQR");
  });
});

describe("leaving Friends", () => {
  it("asks first, saying you can come back after a day and to leave before deleting your account", async () => {
    const sam = await inFriendsAs("Sam");

    expect(await sam.settings("?leave")).toContain(
      "You can start Friends again a day after leaving. If you're deleting your Questionable Focus account, leave Friends first. Leave Friends now",
    );
  });

  it("deletes your name, your code and your follows either way, at once", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    const bea = await inFriendsAs("Bea");
    await alex.follow(sam.code);
    await sam.follow(bea.code);

    const response = await sam.leave();

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("You've left Friends. You can start again a day from now.");
    expect(mainText(await sam.browser.page("/friends"))).toContain("Choose the name your friends see");
    expect(await alex.following()).toContain("You don't follow anyone yet.");
    expect(await bea.followers()).toContain("Nobody follows you yet.");
    expect(await answerTo(await bea.follow(sam.code))).toContain(NOBODY_WITH_THAT_CODE);
  });

  it("lets you start again only a day later, with a new code", async () => {
    const sam = await inFriendsAs("Sam");
    await sam.leave();

    const tooSoon = await sam.browser.submitForm("/friends?index", { intent: "start", name: "Sam" });
    await env.DB.prepare("UPDATE retired_friend_codes SET retired_at = ?")
      .bind(new Date(Date.now() - DAY_MS - 60_000).toISOString())
      .run();
    const aDayLater = await answerTo(await sam.browser.submitForm("/friends?index", { intent: "start", name: "Sam" }));

    expect(tooSoon.status).toBe(400);
    expect(await answerTo(tooSoon)).toContain("You left Friends less than a day ago.");
    expect(aDayLater).toContain("They see you as Sam .");
    expect(aDayLater).not.toContain(sam.code);
  });

  it("leaves no follow behind when a follow lands after the follower left (another tab)", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.leave();
    const caps = { mostFollowing: 100, mostFollowers: 500, mostFollowersEver: 600 };

    // The follow statement itself, as a follow already past Social's profile check would run it.
    const follow = await createFollowRepository(env.DB).follow(
      alex.accountId,
      { by: "code", code: sam.code },
      new Date().toISOString(),
      caps,
    );
    const follows = await env.DB.prepare("SELECT COUNT(*) AS count FROM follows").first<{ count: number }>();

    expect(follow.outcome).toBe("refused");
    expect(follows?.count).toBe(0);
  });
});

describe("the settings page", () => {
  it("explains Friends to someone signed out, and asks an account without a name for one", async () => {
    const withoutAName = new Browser();
    await withoutAName.signIn({ email: `player-${crypto.randomUUID()}@example.com` });

    expect(mainText(await new Browser().page("/friends/settings"))).toContain("Follow your friends");
    expect(mainText(await withoutAName.page("/friends/settings"))).toContain("Choose your name on Friends first.");
  });

  it("refuses a change it doesn't make", async () => {
    const sam = await inFriendsAs("Sam");

    const response = await sam.browser.submitForm("/friends/settings", { intent: "delete-everyone" });

    expect(response.status).toBe(422);
  });
});
