import { env } from "cloudflare:workers";
import { vi } from "vitest";

import { FRIEND_CODE_ALPHABET, FRIEND_CODE_LENGTH, FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { Browser } from "./browser";
import { visibleText } from "./support";

/**
 * Someone signed in to their own account who has started Friends as `name`, with the code their page shows, on a
 * browser in `timeZone` (UTC by default).
 */
export async function inFriendsAs(name: string, { timeZone = "UTC" } = {}) {
  const browser = new Browser({ timeZone });
  const email = `player-${crypto.randomUUID()}@example.com`;
  await browser.signIn({ email });
  const started = mainText(await (await browser.submitForm("/friends?index", { intent: "start", name })).text());
  const code = started.split(" ").find((word) => FRIEND_CODE_PATTERN.test(word));
  if (!code) throw new Error(`${name} has no code: ${started}`);
  const row = await env.DB.prepare("SELECT account_id, public_id FROM friend_profiles WHERE friend_code = ?")
    .bind(code)
    .first<{ account_id: string; public_id: string }>();
  return {
    browser,
    email,
    code,
    accountId: row!.account_id,
    publicId: row!.public_id,
    follow: (typedCode: string) => browser.submitForm("/friends?index", { intent: "follow", code: typedCode }),
    unfollow: (publicId: string) => browser.submitForm("/friends/following", { intent: "unfollow", person: publicId }),
    following: async () => mainText(await browser.page("/friends/following")),
    followers: async (page = 1) => mainText(await browser.page(`/friends/followers?page=${page}`)),
    followBack: (publicId: string) =>
      browser.submitForm("/friends/followers", { intent: "follow-back", person: publicId }),
    removeFollower: (publicId: string) =>
      browser.submitForm("/friends/followers", { intent: "remove", person: publicId }),
    settings: async (search = "") => mainText(await browser.page(`/friends/settings${search}`)),
    rename: (newName: string) => browser.submitForm("/friends/settings", { intent: "rename", name: newName }),
    newCode: () => browser.submitForm("/friends/settings", { intent: "new-code" }),
    leave: () => browser.submitForm("/friends/settings", { intent: "leave" }),
  };
}

/** How a row of the Following list reads: the name, Unfollow, and Block in the More menu. */
export function followingRow(name: string): string {
  return `${name} Unfollow ${moreMenu(name)}`;
}

/** How a row of the Followers list reads: the name, Follow back or Following, and Remove and Block in the More menu. */
export function followerRow(name: string, { followedBack = false } = {}): string {
  return `${name} ${followedBack ? "Following" : "Follow back"} ${moreMenu(name, "Remove ")}`;
}

function moreMenu(name: string, before = ""): string {
  return `More ${before}${name} won't be able to follow you, and you'll stop following each other. Block`;
}

export function mainText(html: string): string {
  return visibleText(html.slice(html.indexOf("<main"), html.indexOf("</main>")));
}

export async function answerTo(response: Response): Promise<string> {
  return mainText(await response.text());
}

/** Stores follows straight into D1, to reach a cap without hundreds of accounts, made at `at` (now by default). */
export async function storeFollows(follows: { follower: string; followed: string; at?: string }[]) {
  await env.DB.batch(
    follows.map(({ follower, followed, at = new Date().toISOString() }) =>
      env.DB.prepare(
        "INSERT INTO follows (follower_account_id, followed_account_id, created_at) VALUES (?, ?, ?)",
      ).bind(follower, followed, at),
    ),
  );
}

/** Stores profiles straight into D1 for accounts that never signed in, named `${name} 1`, `${name} 2` and on. */
export async function storeProfiles(name: string, count: number): Promise<string[]> {
  const accountIds = Array.from({ length: count }, (_, index) => `${name}-account-${index + 1}`);
  await env.DB.batch(
    accountIds.map((accountId, index) =>
      env.DB.prepare(
        "INSERT INTO friend_profiles (account_id, public_id, friend_code, display_name, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(
        accountId,
        `${name}-public-${index + 1}`,
        `${name}-code-${index + 1}`,
        `${name} ${index + 1}`,
        new Date().toISOString(),
      ),
    ),
  );
  return accountIds;
}

const realGetRandomValues = crypto.getRandomValues.bind(crypto);

/** Makes the next friend codes drawn at random be `codes`, in order. */
export function nextFriendCodesDrawnWillBe(...codes: string[]): void {
  vi.spyOn(crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView<ArrayBuffer>>(array: T): T => {
    const code = array instanceof Uint8Array && array.length === FRIEND_CODE_LENGTH ? codes.shift() : undefined;
    if (code === undefined) return realGetRandomValues(array);
    (array as unknown as Uint8Array).set([...code].map((character) => FRIEND_CODE_ALPHABET.indexOf(character)));
    return array;
  });
}
