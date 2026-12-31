import { env } from "cloudflare:workers";
import { Link } from "react-router";

import { createServices } from "../../server/services";
import type { FollowedPerson } from "../../server/social/social";
import { accountState } from "../auth/account";
import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";
import { FollowingList } from "../friends/FollowingList";
import {
  accountMakingTheChange,
  refuseSomeoneNotInYourList,
  refuseUnknownFriendsChange,
} from "../friends/friends-guard.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.following";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Following | Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** What `/friends/following` shows; its loader and its action answer with one of these. */
type FollowingPageData =
  | { view: "signed-out" | "unavailable" | "not-started" }
  | { view: "following"; people: FollowedPerson[]; message?: string };

export async function loader({ context }: Route.LoaderArgs): Promise<FollowingPageData> {
  const session = context.get(sessionContext);
  const { signIn } = accountState(session, (await authClient()) !== null);
  if (signIn !== "signed-in" || !session) return { view: signIn === "unavailable" ? "unavailable" : "signed-out" };
  const { social } = createServices(env);
  if (!(await social.profileOf(session.accountId))) return { view: "not-started" };
  return { view: "following", people: await social.following(session.accountId) };
}

/** Unfollowing someone the account follows (no one else: any other ID is answered as one nobody has). */
export async function action({ request, context }: Route.ActionArgs): Promise<FollowingPageData> {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  if (form.get("intent") !== "unfollow") refuseUnknownFriendsChange();
  const { social } = createServices(env);
  const name = await social.unfollow(accountId, String(form.get("person") ?? ""));
  if (name === undefined) refuseSomeoneNotInYourList();
  return { view: "following", people: await social.following(accountId), message: `You no longer follow ${name}.` };
}

export default function FollowingPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: FollowingPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Following</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "not-started" && (
        <p>Choose your name on Friends first, then follow your friends by their codes.</p>
      )}
      {page.view === "following" && <FollowingList people={page.people} message={page.message} />}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Back to Friends
      </Link>
    </>
  );
}
