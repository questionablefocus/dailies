import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { Browser, onTheRealClock } from "./browser";
import { answerTo, inFriendsAs, storeFollows, storeProfiles, followerRow, followingRow } from "./friends";

const AT_THE_CAP = "You follow 100 people, the most you can. Unfollow someone to add another.";
const NOT_IN_YOUR_LIST = "That person isn't in your list.";

beforeEach(onTheRealClock);

describe("the people who follow you", () => {
  it("are listed newest first, each saying whether you follow them back", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    await storeFollows([
      { follower: sam.accountId, followed: alex.accountId, at: "2026-12-30T10:00:00.000Z" },
      { follower: bea.accountId, followed: alex.accountId, at: "2026-12-31T10:00:00.000Z" },
      { follower: alex.accountId, followed: sam.accountId },
    ]);

    expect(await alex.followers()).toContain(`${followerRow("Bea")} ${followerRow("Sam", { followedBack: true })}`);
  });

  it("come 100 to a page, with Older and Newer between pages", async () => {
    const alex = await inFriendsAs("Alex");
    const fans = await storeProfiles("Fan", 101);
    await storeFollows(
      fans.map((fan, index) => ({ follower: fan, followed: alex.accountId, at: new Date(index * 1000).toISOString() })),
    );

    const first = await alex.followers(1);
    const second = await alex.followers(2);

    expect(first.match(/Fan \d+ Follow back/g)).toHaveLength(100);
    expect(first).toMatch(/^Followers Fan 101 Follow back/);
    expect(first).toContain("Older");
    expect(second).toBe(`Followers ${followerRow("Fan 1")} Newer Back to Friends`);
  });

  it("are nobody's to see but yours", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    const bea = await inFriendsAs("Bea");

    expect(await alex.followers()).toContain("Sam");
    expect(await bea.followers()).not.toContain("Sam");
  });

  it("shows a page past the last there can be as the last, which links back to the first", async () => {
    const alex = await inFriendsAs("Alex");
    const fans = await storeProfiles("Fan", 101);
    await storeFollows(fans.map((fan) => ({ follower: fan, followed: alex.accountId })));

    const farAway = await alex.followers(9e15);

    expect(farAway).toBe(await alex.followers(6));
    expect(farAway).toContain("No more followers. First page");
  });
});

describe("following back", () => {
  it("follows someone who follows you, and shows them as followed", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);

    const response = await alex.followBack(sam.publicId);

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain(`You're following Sam. ${followerRow("Sam", { followedBack: true })}`);
    expect(await alex.following()).toContain(followingRow("Sam"));
  });

  it("isn't held back by their 500 followers", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await storeFollows(
      Array.from({ length: 500 }, (_, index) => ({ follower: `fan-${index}`, followed: sam.accountId })),
    );

    expect(await answerTo(await alex.followBack(sam.publicId))).toContain("You're following Sam.");
  });

  it("never takes anyone past 600 followers, however they follow and unfollow in turn", async () => {
    const sam = await inFriendsAs("Sam");
    const xia = await inFriendsAs("Xia");
    const yuri = await inFriendsAs("Yuri");
    await storeFollows(
      Array.from({ length: 599 }, (_, index) => ({ follower: `fan-${index}`, followed: sam.accountId })),
    );
    await sam.follow(xia.code);
    await sam.follow(yuri.code);

    await xia.followBack(sam.publicId);
    await sam.unfollow(xia.publicId);
    const yurisFollowBack = await yuri.followBack(sam.publicId);
    const yurisCode = await answerTo(await yuri.follow(sam.code));
    const samsFollowers = await env.DB.prepare("SELECT COUNT(*) AS count FROM follows WHERE followed_account_id = ?")
      .bind(sam.accountId)
      .first<{ count: number }>();

    expect(yurisFollowBack.status).toBe(400);
    expect(await answerTo(yurisFollowBack)).toContain("Couldn't follow Sam back right now.");
    expect(yurisCode).toContain("Couldn't follow anyone with that code.");
    expect(samsFollowers?.count).toBe(600);
  });

  it("is allowed up to the 600th follower", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await storeFollows(
      Array.from({ length: 599 }, (_, index) => ({ follower: `fan-${index}`, followed: sam.accountId })),
    );

    expect(await answerTo(await alex.followBack(sam.publicId))).toContain("You're following Sam.");
  });

  it("is refused once you follow 100 people", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await storeFollows(
      Array.from({ length: 100 }, (_, index) => ({ follower: alex.accountId, followed: `idol-${index}` })),
    );

    const response = await alex.followBack(sam.publicId);

    expect(response.status).toBe(400);
    expect(await answerTo(response)).toContain(`${AT_THE_CAP} ${followerRow("Sam")}`);
  });

  it("answers someone who doesn't follow you, and an ID nobody has, alike: with the list and a 404", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    await bea.follow(alex.code);

    const notAFollower = await alex.followBack(sam.publicId);
    const nobodys = await alex.followBack("NOBODYHASTHISID0");

    expect(notAFollower.status).toBe(404);
    expect(await answerTo(notAFollower)).toContain(`${NOT_IN_YOUR_LIST} ${followerRow("Bea")}`);
    expect(nobodys.status).toBe(404);
    expect(await answerTo(nobodys)).toContain(`${NOT_IN_YOUR_LIST} ${followerRow("Bea")}`);
    expect(await alex.following()).toContain("You don't follow anyone yet.");
  });
});

describe("removing a follower", () => {
  it("stops them following you, and says they can follow again with your code", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);

    const response = await alex.removeFollower(sam.publicId);

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain(
      "Sam can follow you again with your code, unless you get a new one. If they do, you can block them. Nobody follows you yet.",
    );
    expect(await sam.following()).toContain("You don't follow anyone yet.");
  });

  it("says someone you follow can follow you back from their Followers page", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await alex.followBack(sam.publicId);

    const response = await alex.removeFollower(sam.publicId);

    expect(await answerTo(response)).toContain(
      "Sam can follow you back from their Followers page. To stop that, block them.",
    );
    expect(await sam.followers()).toContain(followerRow("Alex"));
  });

  it("says only that they no longer follow you when a code can't bring them back (you have 500 followers)", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await storeFollows(
      Array.from({ length: 500 }, (_, index) => ({ follower: `fan-${index}`, followed: alex.accountId })),
    );

    expect(await answerTo(await alex.removeFollower(sam.publicId))).toContain("Sam no longer follows you.");
  });

  it("answers a second Remove of the same person with the list and a 404", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await alex.removeFollower(sam.publicId);

    const again = await alex.removeFollower(sam.publicId);

    expect(again.status).toBe(404);
    expect(await answerTo(again)).toContain(`${NOT_IN_YOUR_LIST} Nobody follows you yet.`);
  });

  it("refuses a change the page doesn't make", async () => {
    const alex = await inFriendsAs("Alex");

    const response = await alex.browser.submitForm("/friends/followers", { intent: "follow-everyone" });

    expect(response.status).toBe(422);
  });
});

describe("following by code someone who follows you", () => {
  it("isn't held back by their 500 followers, as following back isn't", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await storeFollows(
      Array.from({ length: 500 }, (_, index) => ({ follower: `fan-${index}`, followed: sam.accountId })),
    );

    expect(await answerTo(await alex.follow(sam.code))).toContain("You're following Sam.");
  });
});

describe("a change on Followers from an account that hasn't started Friends", () => {
  it("answers with the page that asks for a name first, as a visit would", async () => {
    const browser = new Browser();
    await browser.signIn({ email: `player-${crypto.randomUUID()}@example.com` });

    const response = await browser.submitForm("/friends/followers", { intent: "remove", person: "ANYONE" });

    expect(response.status).toBe(400);
    expect(await answerTo(response)).toContain("Choose your name on Friends first");
  });
});
