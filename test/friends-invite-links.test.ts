import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { Browser, onTheRealClock, signInPath } from "./browser";
import { answerTo, inFriendsAs, mainText } from "./friends";
import { requestUntilRefused } from "./support";

const DEAD_LINK = "Couldn't follow anyone with this link. Ask your friend for a new one.";
const { FRIENDS_CHANGES_PER_ACCOUNT } = RATE_LIMITS;

beforeEach(onTheRealClock);
afterEach(() => vi.restoreAllMocks());

type InFriends = Awaited<ReturnType<typeof inFriendsAs>>;

function followByLink(person: InFriends | { browser: Browser }, code: string) {
  return person.browser.submitForm(`/friends/add/${code}`, { intent: "follow" });
}

describe("an invite link", () => {
  it("asks someone signed out to sign in, coming back to the link, and names nobody, even to link previews", async () => {
    const sam = await inFriendsAs("Sam");

    const html = await new Browser().page(`/friends/add/${sam.code}`);

    expect(mainText(html)).toContain("Sign in to follow your friend on Dailies. Sign in");
    expect(html).toContain(`href="${signInPath(`/friends/add/${sam.code}`)}"`);
    expect(html).toContain('<meta property="og:title" content="Follow a friend on Dailies"/>');
    expect(html).not.toContain("Sam");
  });

  it("follows the friend who sent it, answering as a typed code does", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");

    const page = mainText(await alex.browser.page(`/friends/add/${sam.code}`));
    const followed = await followByLink(alex, sam.code);

    expect(page).toContain("Follow the friend who sent you this link. Follow");
    expect(page).not.toContain("Sam");
    expect(await answerTo(followed)).toContain("You're following Sam.");
    expect(await alex.following()).toContain("Sam");
  });

  it("starts Friends and follows, for someone signed in without a name on Friends yet", async () => {
    const sam = await inFriendsAs("Sam");
    const newcomer = new Browser();
    await newcomer.signIn({ email: `player-${crypto.randomUUID()}@example.com` });

    const page = mainText(await newcomer.page(`/friends/add/${sam.code}`));
    const followed = await newcomer.submitForm(`/friends/add/${sam.code}`, { intent: "start-and-follow", name: "Bea" });

    expect(page).toContain("Choose the name your friends see");
    expect(page).toContain("Follow");
    expect(await answerTo(followed)).toContain("You're following Sam.");
    expect(mainText(await newcomer.page("/friends"))).toContain("They see you as Bea");
  });

  it("is your own, said so, with Invite a friend", async () => {
    const sam = await inFriendsAs("Sam");

    expect(mainText(await sam.browser.page(`/friends/add/${sam.code}`))).toContain(
      "This is your invite link. Invite a friend",
    );
  });

  it("answers a code nobody has and a blocked one alike, as a link", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    await sam.follow(alex.code);
    await alex.browser.submitForm("/friends/followers", { intent: "block", person: sam.publicId });

    const unknown = await followByLink(alex, "ZZZZZ");
    const blocked = await followByLink(alex, sam.code);

    expect([unknown.status, blocked.status]).toEqual([400, 400]);
    expect(await answerTo(unknown)).toContain(DEAD_LINK);
    expect(await answerTo(blocked)).toContain(DEAD_LINK);
  });

  it("never reads its code when opened: only Follow looks it up", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");
    const bound: unknown[] = [];
    const prepare = env.DB.prepare.bind(env.DB);
    vi.spyOn(env.DB, "prepare").mockImplementation((sql: string) => {
      const statement = prepare(sql);
      const bind = statement.bind.bind(statement);
      statement.bind = (...values: unknown[]) => {
        bound.push(...values);
        return bind(...values);
      };
      return statement;
    });

    await alex.browser.page(`/friends/add/${sam.code}`);
    const boundOnOpening = [...bound];
    await followByLink(alex, sam.code);

    expect(boundOnOpening).not.toContain(sam.code);
    expect(bound).toContain(sam.code);
  });

  it("follows within the same limits as a typed code", async () => {
    const sam = await inFriendsAs("Sam");
    const alex = await inFriendsAs("Alex");

    const { letThrough, refusal } = await requestUntilRefused(2 * FRIENDS_CHANGES_PER_ACCOUNT.limit + 1, () =>
      followByLink(alex, sam.code),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FRIENDS_CHANGES_PER_ACCOUNT.limit - 2);
    expect(refusal?.status).toBe(429);
  });
});
