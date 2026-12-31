import { env } from "cloudflare:workers";

import { FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { Browser } from "./browser";
import { visibleText } from "./support";

/** Someone signed in to their own account who has started Friends as `name`, with the code their page shows. */
export async function inFriendsAs(name: string) {
  const browser = new Browser();
  await browser.signIn({ email: `player-${crypto.randomUUID()}@example.com` });
  const started = mainText(await (await browser.submitForm("/friends?index", { intent: "start", name })).text());
  const code = started.split(" ").find((word) => FRIEND_CODE_PATTERN.test(word));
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
    followers: async (page = 1) => mainText(await browser.page(`/friends/followers?page=${page}`)),
    followBack: (publicId: string) =>
      browser.submitForm("/friends/followers", { intent: "follow-back", person: publicId }),
    removeFollower: (publicId: string) =>
      browser.submitForm("/friends/followers", { intent: "remove", person: publicId }),
  };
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
