import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { onTheRealClock } from "./browser";
import { answerTo, inFriendsAs } from "./friends";

const NOBODY_WITH_THAT_CODE = "Couldn't follow anyone with that code. Check it with your friend.";
const NOT_IN_YOUR_LIST = "That person isn't in your list.";

beforeEach(onTheRealClock);

type InFriends = Awaited<ReturnType<typeof inFriendsAs>>;

function block(blocker: InFriends, blocked: InFriends, from: "following" | "followers") {
  return blocker.browser.submitForm(`/friends/${from}`, { intent: "block", person: blocked.publicId });
}

function unblock(blocker: InFriends, publicId: string) {
  return blocker.browser.submitForm("/friends/settings", { intent: "unblock", person: publicId });
}

async function blocksStored(): Promise<number> {
  return (await env.DB.prepare("SELECT COUNT(*) AS count FROM blocks").first<{ count: number }>())!.count;
}

describe("blocking", () => {
  it("from Following ends both follows, and then neither can follow the other by code", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await alex.follow(sam.code);
    await sam.follow(alex.code);

    const response = await block(alex, sam, "following");

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain(
      "You blocked Sam. Neither of you can follow the other now. You don't follow anyone yet.",
    );
    expect(await sam.following()).toContain("You don't follow anyone yet.");
    expect(await answerTo(await sam.follow(alex.code))).toContain(NOBODY_WITH_THAT_CODE);
    expect(await answerTo(await alex.follow(sam.code))).toContain(NOBODY_WITH_THAT_CODE);
  });

  it("from Followers ends their follow, and a follow back of them can't happen", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);

    const response = await block(alex, sam, "followers");

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("You blocked Sam. Neither of you can follow the other now.");
    expect(await alex.followers()).toContain("Nobody follows you yet.");
    expect((await alex.followBack(sam.publicId)).status).toBe(404);
  });

  it("answers someone in neither list, and an ID nobody has, alike: with the list and a 404", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");

    const notInYourLists = await block(alex, sam, "following");
    const nobodys = await alex.browser.submitForm("/friends/following", { intent: "block", person: "NOBODY" });

    expect(notInYourLists.status).toBe(404);
    expect(await answerTo(notInYourLists)).toContain(NOT_IN_YOUR_LIST);
    expect(nobodys.status).toBe(404);
    expect(await blocksStored()).toBe(0);
  });

  it("changes nothing once you've blocked 100 people", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await env.DB.batch(
      Array.from({ length: 100 }, (_, index) =>
        env.DB.prepare(
          "INSERT INTO blocks (blocker_account_id, blocked_account_id, blocked_public_id, created_at) VALUES (?, ?, ?, ?)",
        ).bind(alex.accountId, `pest-${index}`, `PEST${index}`, new Date().toISOString()),
      ),
    );

    const response = await block(alex, sam, "followers");

    expect(response.status).toBe(400);
    expect(await answerTo(response)).toContain(
      "You've blocked 100 people, the most you can. Unblock someone first. Sam Follow back",
    );
    expect(await alex.followers()).toContain("Sam");
  });
});

describe("blocking someone already blocked", () => {
  it("answers that they're blocked, not the cap, when a follow got past the block (an old Worker in a deploy)", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO blocks (blocker_account_id, blocked_account_id, blocked_public_id, created_at) VALUES (?, ?, ?, ?)",
      ).bind(alex.accountId, sam.accountId, sam.publicId, new Date().toISOString()),
      env.DB.prepare(
        "INSERT INTO follows (follower_account_id, followed_account_id, created_at) VALUES (?, ?, ?)",
      ).bind(sam.accountId, alex.accountId, new Date().toISOString()),
    ]);

    const response = await block(alex, sam, "followers");

    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("You blocked Sam. Neither of you can follow the other now.");
    expect(await alex.followers()).toContain("Nobody follows you yet.");
  });
});

describe("the Blocked list", () => {
  it("lists the people you've blocked, and Unblock ends a block without bringing back any follow", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await block(alex, sam, "followers");

    const listed = await alex.settings();
    const response = await unblock(alex, sam.publicId);

    expect(listed).toContain("Blocked Sam Unblock");
    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain("Sam is unblocked.");
    expect(await alex.followers()).toContain("Nobody follows you yet.");
    expect(await answerTo(await sam.follow(alex.code))).toContain("You're following Alex.");
  });

  it("answers an ID you haven't blocked with the page and a 404", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");

    const response = await unblock(alex, sam.publicId);

    expect(response.status).toBe(404);
    expect(await answerTo(response)).toContain(NOT_IN_YOUR_LIST);
  });

  it("keeps someone who left as 'Someone who left Friends', still unblockable", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    await sam.follow(alex.code);
    await block(alex, sam, "followers");
    await sam.leave();

    const listed = await alex.settings();
    const response = await unblock(alex, sam.publicId);

    expect(listed).toContain("Blocked Someone who left Friends Unblock");
    expect(await answerTo(response)).toContain("Someone who left Friends is unblocked.");
  });
});

describe("leaving Friends and blocks", () => {
  it("deletes the blocks you made, and keeps the blocks others made of you", async () => {
    const alex = await inFriendsAs("Alex");
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    await sam.follow(alex.code);
    await bea.follow(sam.code);
    await block(alex, sam, "followers");
    await block(sam, bea, "followers");

    await sam.leave();
    const blocks = await env.DB.prepare("SELECT blocker_account_id, blocked_account_id FROM blocks").all<{
      blocker_account_id: string;
      blocked_account_id: string;
    }>();

    expect(blocks.results).toEqual([{ blocker_account_id: alex.accountId, blocked_account_id: sam.accountId }]);
  });
});
