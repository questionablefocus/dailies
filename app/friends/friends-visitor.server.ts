import type { Session } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";
import type { RouterContextProvider } from "react-router";

import { createServices } from "../../server/services";
import type { FriendProfile, Social } from "../../server/social/social";
import { accountState } from "../auth/account";
import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";

/** What every Friends page shows someone who isn't signed in, or where signing in isn't set up. */
export type SignedOutPage = { view: "signed-out" | "unavailable" };

/** Who is visiting a Friends page: someone signed out, an account that hasn't started Friends, or one that has. */
export type FriendsVisitor<T> =
  | { kind: "signed-out"; page: SignedOutPage }
  | { kind: "not-started"; session: Session }
  | { kind: "in-friends"; session: Session; profile: FriendProfile; pageData: T };

/**
 * Works out who is visiting a Friends page, for its loader. For an account, it reads the profile and, at the same
 * time, whatever else the page shows (`readPageData`), so a page is one round of reads. That read runs for an account
 * that hasn't started Friends too, the price of one round, so it must be one that finds nothing and writes nothing for
 * such an account (its follows, or its blocks: it has none); a page that needs more reads it once it has the profile,
 * as `/friends` reads the board.
 */
export async function friendsVisitor<T>(
  context: Readonly<RouterContextProvider>,
  readPageData: (social: Social, accountId: string) => Promise<T>,
): Promise<FriendsVisitor<T>> {
  const session = context.get(sessionContext);
  const { signIn } = accountState(session, (await authClient()) !== null);
  if (signIn !== "signed-in" || !session) {
    return { kind: "signed-out", page: { view: signIn === "unavailable" ? "unavailable" : "signed-out" } };
  }
  const { social } = createServices(env);
  const [profile, pageData] = await Promise.all([
    social.profileOf(session.accountId),
    readPageData(social, session.accountId),
  ]);
  return profile ? { kind: "in-friends", session, profile, pageData } : { kind: "not-started", session };
}
