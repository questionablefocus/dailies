import type { Session } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";
import type { RouterContextProvider } from "react-router";

import { createServices } from "../../server/services";
import type { FriendProfile } from "../../server/social/social";
import { accountState } from "../auth/account";
import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";

type Social = ReturnType<typeof createServices>["social"];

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
 * that hasn't started Friends too (it finds nothing, as such an account has no follows), the price of one round. A page
 * that shows nothing but the profile reads nothing else.
 */
export function friendsVisitor(context: Readonly<RouterContextProvider>): Promise<FriendsVisitor<undefined>>;
export function friendsVisitor<T>(
  context: Readonly<RouterContextProvider>,
  readPageData: (social: Social, accountId: string) => Promise<T>,
): Promise<FriendsVisitor<T>>;
export async function friendsVisitor<T>(
  context: Readonly<RouterContextProvider>,
  readPageData?: (social: Social, accountId: string) => Promise<T>,
): Promise<FriendsVisitor<T | undefined>> {
  const session = context.get(sessionContext);
  const { signIn } = accountState(session, (await authClient()) !== null);
  if (signIn !== "signed-in" || !session) {
    return { kind: "signed-out", page: { view: signIn === "unavailable" ? "unavailable" : "signed-out" } };
  }
  const { social } = createServices(env);
  const [profile, pageData] = await Promise.all([
    social.profileOf(session.accountId),
    readPageData?.(social, session.accountId),
  ]);
  return profile ? { kind: "in-friends", session, profile, pageData } : { kind: "not-started", session };
}
