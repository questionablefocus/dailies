import { env } from "cloudflare:workers";
import { Link } from "react-router";

import { createServices } from "../../server/services";
import type { ChangeAnswer, FollowersPageShown } from "../../server/social/social";
import { FollowersList } from "../friends/FollowersList";
import { answerListChange, changeAsked } from "../friends/friends-changes.server";
import { accountMakingTheChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.followers";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Followers | Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** One page of the followers list as the page shows it, with what a change answered. */
type FollowersListPage = { view: "followers" } & FollowersPageShown & { answer?: ChangeAnswer };

/** What `/friends/followers` shows; its loader and its action answer with one of these. */
type FollowersPageData = SignedOutPage | { view: "not-started" } | FollowersListPage;

/**
 * The page of followers asked for in the URL, `?page=2` and on, newest first; anything else is the first. A form on
 * the page posts to its own URL, so its action reads the same page.
 */
function pageAsked(request: Request): number {
  const page = Number(new URL(request.url).searchParams.get("page"));
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export async function loader({ request, context }: Route.LoaderArgs): Promise<FollowersPageData> {
  const visitor = await friendsVisitor(context, (social, accountId) => social.followers(accountId, pageAsked(request)));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "not-started" };
  return { view: "followers", ...visitor.pageData };
}

/**
 * Following back or removing a follower, answering with the same page of the list. Anyone who doesn't follow the
 * account (an ID nobody has, or someone already removed) is answered alike, with the list and a 404.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const person = String(form.get("person") ?? "");
  const change = changeAsked(
    {
      "follow-back": () => createServices(env).social.followBack(accountId, person, new Date()),
      remove: () => createServices(env).social.removeFollower(accountId, person),
      block: () => createServices(env).social.block(accountId, person, new Date()),
    },
    form.get("intent"),
  );
  return answerListChange(await change(), async () => ({
    view: "followers" as const,
    ...(await createServices(env).social.followers(accountId, pageAsked(request))),
  }));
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
