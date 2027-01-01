import { beforeEach, describe, expect, it } from "vitest";

import { Browser, onTheRealClock } from "./browser";
import { answerTo, inFriendsAs, mainText, storeFollows, storeProfiles, followingRow } from "./friends";

const NOBODY_WITH_THAT_CODE = "Couldn't follow anyone with that code. Check it with your friend.";
const AT_THE_CAP = "You follow 100 people, the most you can. Unfollow someone to add another.";

beforeEach(onTheRealClock);

describe("following by code", () => {
  it("follows the person with the code, says so and counts them on Friends", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");

    const response = await alex.follow(sam.code);

    expect(response.status).toBe(200);
    const answer = await answerTo(response);
    expect(answer).toContain("You're following Sam.");
    expect(answer).toContain("Following · 1");
    expect(await alex.following()).toContain(followingRow("Sam"));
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

    expect(again).toContain("You already follow Sam.");
    expect(again).toContain("Following · 1");
  });

  it("shows the real count when Friends is started again from a stale tab", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);

    const startedAgain = await answerTo(
      await alex.browser.submitForm("/friends?index", { intent: "start", name: "Alexander" }),
    );

    expect(startedAgain).toContain(`Your friend code ${alex.code}`);
    expect(startedAgain).toContain("Following · 1");
    expect(await alex.settings()).toContain("They see you as Alex .");
  });

  it("answers your own code without following yourself", async () => {
    const sam = await inFriendsAs("Sam");

    const answer = await answerTo(await sam.follow(sam.code));

    expect(answer).toContain("That's your code. Share it so friends can follow you.");
    expect(answer).toContain("Following · 0");
  });

  it.each([
    ["", "Type your friend's code."],
    ["- -", "Type your friend's code."],
  ])("asks for a code when the box has %j", async (typed, answer) => {
    const alex = await inFriendsAs("Alex");

    const response = await alex.follow(typed);

    expect(response.status).toBe(400);
    expect(await answerTo(response)).toContain(answer);
  });

  it.each([["ZZ!2Z"], ["ABC"], ["A".repeat(21)]])("refuses %j as no code anyone has", async (typed) => {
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

    for (const answer of [full, unknown]) {
      expect(answer).toContain(NOBODY_WITH_THAT_CODE);
      expect(answer).toContain("Following · 0");
    }
  });

  it("answers someone following 100 people the same, whatever the code, before looking it up", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    const idols = await storeProfiles("idol", 100);
    await storeFollows(idols.map((followed) => ({ follower: alex.accountId, followed })));

    const withSamsCode = await answerTo(await alex.follow(sam.code));
    const withNobodysCode = await answerTo(await alex.follow("ZZZZZ"));

    for (const answer of [withSamsCode, withNobodysCode]) {
      expect(answer).toContain(AT_THE_CAP);
      expect(answer).toContain("Following · 100");
    }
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

    expect(before).toContain(`${followingRow("Bea")} ${followingRow("Sam")}`);
    expect(response.status).toBe(200);
    expect(await answerTo(response)).toContain(`You no longer follow Sam. ${followingRow("Bea")}`);
    expect(await alex.following()).not.toContain("Sam");
  });

  it("answers an ID you don't follow as one nobody has, with the list", async () => {
    const sam = await inFriendsAs("Sam");
    const bea = await inFriendsAs("Bea");
    const alex = await inFriendsAs("Alex");
    await alex.follow(bea.code);

    const notFollowed = await alex.unfollow(sam.publicId);
    const nobodys = await alex.unfollow("NOBODYHASTHISID0");

    expect(notFollowed.status).toBe(404);
    expect(await answerTo(notFollowed)).toBe(
      `Following That person isn't in your list. ${followingRow("Bea")} Back to Friends`,
    );
    expect(nobodys.status).toBe(404);
    expect(await answerTo(nobodys)).toBe(
      `Following That person isn't in your list. ${followingRow("Bea")} Back to Friends`,
    );
  });

  it("answers a second Unfollow of the same person (a double tap, a stale tab) with the list", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await alex.follow(sam.code);

    await alex.unfollow(sam.publicId);
    const again = await alex.unfollow(sam.publicId);

    expect(again.status).toBe(404);
    expect(await answerTo(again)).toContain("That person isn't in your list. You don't follow anyone yet.");
  });

  it("refuses a change the page doesn't make", async () => {
    const alex = await inFriendsAs("Alex");

    const response = await alex.browser.submitForm("/friends/following", { intent: "follow-everyone" });

    expect(response.status).toBe(422);
    expect(await answerTo(response)).toBe("Friends That isn't a change Friends knows. Back to Friends");
  });

  it("explains Friends to someone signed out, and sends an account without a name to choose one", async () => {
    const signedOut = mainText(await new Browser().page("/friends/following"));
    const withoutAName = new Browser();
    await withoutAName.signIn({ email: `player-${crypto.randomUUID()}@example.com` });

    expect(signedOut).toContain("Follow your friends and see how you compare on each day's puzzles.");
    expect(mainText(await withoutAName.page("/friends/following"))).toContain("Choose your name on Friends first");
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

describe("a follow from an account that hasn't started Friends (a crafted form)", () => {
  it("answers with the name step, suggesting the account's name", async () => {
    const browser = new Browser();
    await browser.signIn();

    const response = await browser.submitForm("/friends?index", { intent: "follow", code: "ABCDE" });
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(mainText(html)).toContain("Choose your name first.");
    expect(html).toMatch(/id="display-name"[^>]*value="Test"/);
  });
});

describe("an Unfollow from an account that hasn't started Friends (a crafted form, or a tab left open after leaving)", () => {
  it("answers with the page that asks for a name first, as a visit would", async () => {
    const sam = await inFriendsAs("Sam");
    await sam.leave();

    const response = await sam.unfollow("ANYONE");

    expect(response.status).toBe(400);
    expect(await answerTo(response)).toContain("Choose your name on Friends first");
  });
});
