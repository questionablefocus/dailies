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
  | { kind: "in-friends"; session: Session; profile: FriendProfile; alongside: T };

/**
 * Works out who is visiting a Friends page, for its loader. For an account, it reads the profile and, at the same
 * time, whatever else the page shows (`readAlongside`), so a page is one round of reads.
 */
export async function friendsVisitor<T>(
  context: Readonly<RouterContextProvider>,
  readAlongside: (social: Social, accountId: string) => Promise<T>,
): Promise<FriendsVisitor<T>> {
  const session = context.get(sessionContext);
  const { signIn } = accountState(session, (await authClient()) !== null);
  if (signIn !== "signed-in" || !session) {
    return { kind: "signed-out", page: { view: signIn === "unavailable" ? "unavailable" : "signed-out" } };
  }
  const { social } = createServices(env);
  const [profile, alongside] = await Promise.all([
    social.profileOf(session.accountId),
    readAlongside(social, session.accountId),
  ]);
  return profile ? { kind: "in-friends", session, profile, alongside } : { kind: "not-started", session };
}
