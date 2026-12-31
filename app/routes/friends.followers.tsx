import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { createServices } from "../../server/services";
import type { Follower } from "../../server/social/social";
import { FollowersList } from "../friends/FollowersList";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.followers";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Followers | Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** What `/friends/followers` shows; its loader and its action answer with one of these. */
type FollowersPageData =
  | SignedOutPage
  | { view: "not-started" }
  | { view: "followers"; people: Follower[]; page: number; more: boolean; message?: string; isProblem?: boolean };

/** The page of followers asked for, `?page=2` and on, newest first; anything else is the first. */
function pageNumber(value: string | null): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export async function loader({ request, context }: Route.LoaderArgs): Promise<FollowersPageData> {
  const page = pageNumber(new URL(request.url).searchParams.get("page"));
  const visitor = await friendsVisitor(context, (social, accountId) => social.followers(accountId, page));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "not-started" };
  return { view: "followers", page, ...visitor.pageData };
}

/**
 * Following back or removing a follower, answering with the same page of the list. Anyone who doesn't follow the
 * account (an ID nobody has, or someone already removed) is answered alike, with the list and a 404.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const intent = form.get("intent");
  const person = String(form.get("person") ?? "");
  const page = pageNumber(String(form.get("page")));
  const { social } = createServices(env);
  if (intent !== "follow-back" && intent !== "remove") refuseUnknownFriendsChange();
  const change =
    intent === "follow-back"
      ? await social.followBack(accountId, person, new Date())
      : await social.removeFollower(accountId, person);
  const list = { view: "followers", page, ...(await social.followers(accountId, page)) } as const;
  if (change.kind === "not-a-follower") {
    return data<FollowersPageData>({ ...list, message: "That person isn't in your list.", isProblem: true }, 404);
  }
  const isProblem = change.kind === "problem";
  return data<FollowersPageData>({ ...list, message: change.message, isProblem }, isProblem ? 400 : 200);
}

export default function FollowersPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: FollowersPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Followers</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "not-started" && (
        <p>Choose your name on Friends first, and friends can follow you by your code.</p>
      )}
      {page.view === "followers" && <FollowersList {...page} />}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Back to Friends
      </Link>
    </>
  );
}
