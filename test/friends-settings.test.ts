import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createFollowRepository } from "../server/social/follow-repository";
import { FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { createSocial, FOLLOW_CAPS } from "../server/social/social";
import { Browser, onTheRealClock } from "./browser";
import { answerTo, inFriendsAs, mainText, nextFriendCodesDrawnWillBe, followingRow } from "./friends";

const NOBODY_WITH_THAT_CODE = "Couldn't follow anyone with that code. Check it with your friend.";
const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(onTheRealClock);
afterEach(() => vi.restoreAllMocks());

/** The code the settings page shows. */
function codeIn(settings: string): string | undefined {
  return settings.split(" ").find((word) => FRIEND_CODE_PATTERN.test(word));
}

/** Moves every code the account gave up `ms` further into the past, as if that time had gone by. */
async function timePasses(accountId: string, ms: number) {
  await env.DB.prepare(
    "UPDATE retired_friend_codes SET retired_at = strftime('%Y-%m-%dT%H:%M:%fZ', retired_at, ?) WHERE account_id = ?",
  )
    .bind(`-${ms / 1000} seconds`, accountId)
    .run();
}

describe("renaming", () => {
  it("changes the name the people who follow you see, at once", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);

    const response = await sam.rename("Samuel");

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("Friends see you as Samuel now.");
    expect(await alex.following()).toContain(followingRow("Samuel"));
  });

  it("refuses a name that breaks the rules, keeping what was typed", async () => {
    const sam = await inFriendsAs("Sam");

    const response = await sam.rename("sam@example.com");
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(mainText(html)).toContain("A name can't have an @, so it's never an email address.");
    expect(html).toMatch(
      /aria-invalid="true"[^>]*value="sam@example.com"|value="sam@example.com"[^>]*aria-invalid="true"/,
    );
    expect(mainText(html)).toContain("They see you as Sam .");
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
    expect(newCode).toMatch(FRIEND_CODE_PATTERN);
    expect(newCode).not.toBe(sam.code);
    expect(await answerTo(await bea.follow(sam.code))).toContain(NOBODY_WITH_THAT_CODE);
    expect(await answerTo(await bea.follow(newCode!))).toContain("You're following Sam.");
    expect(await alex.following()).toContain(followingRow("Sam"));
  });

  it("is refused a second time within the hour", async () => {
    const sam = await inFriendsAs("Sam");
    await sam.newCode();

    const again = await sam.newCode();

    expect(again.status).toBe(400);
    expect(await answerTo(again)).toContain("You can get a new code once an hour. Try again later.");
  });

  it("takes over a code's row when the code was given up before, over a year ago, by someone else", async () => {
    const sam = await inFriendsAs("Sam");
    const yearsAgo = new Date(Date.now() - 400 * DAY_MS).toISOString();
    const retiredLongAgo = (code: string) =>
      env.DB.prepare("INSERT INTO retired_friend_codes (code, account_id, retired_at) VALUES (?, 'someone-else', ?)")
        .bind(code, yearsAgo)
        .run();
    await retiredLongAgo(sam.code);

    const newCode = await sam.newCode();
    const samsNewCode = codeIn(await answerTo(newCode))!;
    await retiredLongAgo(samsNewCode);
    const left = await sam.leave();
    const rows = await env.DB.prepare("SELECT code, account_id FROM retired_friend_codes ORDER BY code").all<{
      code: string;
      account_id: string;
    }>();

    expect(newCode.status).toBe(200);
    expect(left.status).toBe(200);
    expect(rows.results).toEqual(
      [sam.code, samsNewCode].toSorted().map((code) => ({ code, account_id: sam.accountId })),
    );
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
    await timePasses(sam.accountId, DAY_MS + 60_000);
    const aDayLater = await answerTo(await sam.browser.submitForm("/friends?index", { intent: "start", name: "Sam" }));

    expect(tooSoon.status).toBe(400);
    expect(await answerTo(tooSoon)).toContain("You left Friends less than a day ago.");
    expect(aDayLater).toContain("They see you as Sam .");
    expect(aDayLater).not.toContain(sam.code);
  });

  it("holds both limits through a leave-and-start loop", async () => {
    const sam = await inFriendsAs("Sam");
    const start = () => sam.browser.submitForm("/friends?index", { intent: "start", name: "Sam" });
    await sam.newCode();
    await sam.leave();

    const startedRightAway = await start();
    await timePasses(sam.accountId, 2 * 60 * 60 * 1000);
    const startedHoursLater = await start();
    await timePasses(sam.accountId, DAY_MS);
    const startedADayLater = await start();
    const newCodeAfterADay = await sam.newCode();
    const anotherNewCode = await sam.newCode();

    expect(startedRightAway.status).toBe(400);
    expect(startedHoursLater.status).toBe(400);
    expect(startedADayLater.status).toBe(200);
    expect(newCodeAfterADay.status).toBe(200);
    expect(anotherNewCode.status).toBe(400);
  });

  // HTTP can't stage these races, so they're staged through Social with a stale first read of the account's last
  // given-up code: only the statements' own checks can then hold the limits.
  it("refuses a start in the day after leaving even when the read that checks it is stale", async () => {
    const sam = await inFriendsAs("Sam");
    await sam.leave();

    const started = await createSocial(withAStaleRetiredRead(env.DB)).startFriends(sam.accountId, "Sam", new Date());
    const profiles = await env.DB.prepare("SELECT COUNT(*) AS count FROM friend_profiles WHERE account_id = ?")
      .bind(sam.accountId)
      .first<{ count: number }>();

    expect(started.kind).toBe("left-too-recently");
    expect(profiles?.count).toBe(0);
  });

  it("refuses a second New code within the hour even when the read that checks it is stale", async () => {
    const sam = await inFriendsAs("Sam");
    const firstNewCode = codeIn(await answerTo(await sam.newCode()));

    const changed = await createSocial(withAStaleRetiredRead(env.DB)).newCode(sam.accountId, new Date());
    const retired = await env.DB.prepare("SELECT COUNT(*) AS count FROM retired_friend_codes").first<{
      count: number;
    }>();

    expect(changed.kind === "answered" && changed.answer.message).toBe(
      "You can get a new code once an hour. Try again later.",
    );
    expect(changed.kind === "answered" && changed.profile.friendCode).toBe(firstNewCode);
    expect(retired?.count).toBe(1);
  });

  it("leaves no follow behind when a follow lands after the follower left (another tab)", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.leave();
    // The follow statement itself, as a follow already past Social's profile check would run it.
    const follow = await createFollowRepository(env.DB).follow(
      alex.accountId,
      { by: "code", code: sam.code },
      new Date().toISOString(),
      FOLLOW_CAPS,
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

/**
 * The database, except that its first read of an account's last given-up code answers "never", as a stale read would.
 * It stands in for `profiles.lastRetiredAt` (in server/social/profile-repository.ts), found by its SQL's
 * `MAX(retired_at)` and read with `.first()`: change that read and this must change with it.
 */
function withAStaleRetiredRead(db: D1Database): D1Database {
  let stale = true;
  return new Proxy(db, {
    get(target, property) {
      if (property === "prepare") {
        return (sql: string) => {
          if (!stale || !sql.includes("MAX(retired_at)")) return target.prepare(sql);
          stale = false;
          return { bind: () => ({ first: async () => ({ retired_at: null }) }) };
        };
      }
      const value: unknown = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
