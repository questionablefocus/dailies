import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { createServices } from "../../server/services";
import { type ChangeAnswer, type FollowedPerson, NOT_IN_YOUR_LIST } from "../../server/social/social";
import { FollowingList } from "../friends/FollowingList";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.following";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Following | Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** What `/friends/following` shows; its loader and its action answer with one of these. */
type FollowingPageData =
  | SignedOutPage
  | { view: "not-started" }
  | { view: "following"; people: FollowedPerson[]; answer?: ChangeAnswer };

export async function loader({ context }: Route.LoaderArgs): Promise<FollowingPageData> {
  const visitor = await friendsVisitor(context, (social, accountId) => social.following(accountId));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "not-started" };
  return { view: "following", people: visitor.pageData };
}

/**
 * Unfollowing someone the account follows, answering with the list. Anyone else (an ID nobody has, or someone already
 * unfollowed in another tab or by a second tap) is answered alike, with the list and a 404, so an ID's answer says
 * nothing about who exists.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent !== "unfollow" && intent !== "block") refuseUnknownFriendsChange();
  const { social } = createServices(env);
  const person = String(form.get("person") ?? "");
  const change =
    intent === "unfollow"
      ? await social.unfollow(accountId, person)
      : await social.block(accountId, person, new Date());
  if (change.kind === "not-started") return data<FollowingPageData>({ view: "not-started" }, 400);
  const people = await social.following(accountId);
  if (change.kind === "not-in-your-list") {
    return data<FollowingPageData>({ view: "following", people, answer: NOT_IN_YOUR_LIST }, 404);
  }
  return data<FollowingPageData>(
    { view: "following", people, answer: change.answer },
    change.answer.isProblem ? 400 : 200,
  );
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
      {page.view === "following" && <FollowingList people={page.people} answer={page.answer} />}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Back to Friends
      </Link>
    </>
  );
}
