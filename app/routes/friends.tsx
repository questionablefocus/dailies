import { env } from "cloudflare:workers";
import { data } from "react-router";

import { createServices } from "../../server/services";
import { MOST_TYPED_NAME_LENGTH, suggestedDisplayName } from "../../server/social/display-name";
import type { FollowAnswer, FriendProfile as FriendsProfile } from "../../server/social/social";
import { accountState } from "../auth/account";
import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";
import { AddAFriend } from "../friends/AddAFriend";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { NameStep } from "../friends/NameStep";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import { YourFriendCode } from "../friends/YourFriendCode";
import type { Route } from "./+types/friends";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** What `/friends` shows. Its loader and its actions all answer with one of these, so the page is always whole. */
type FriendsPageData =
  | { view: "signed-out" | "unavailable" }
  | { view: "name-step"; name: string; problem?: string }
  | { view: "profile"; displayName: string; friendCode: string; following: number; follow?: FollowResult };

/** What following by code answered, with the code kept in the box when it's a problem to fix. */
type FollowResult = FollowAnswer & { code: string };

export async function loader({ context }: Route.LoaderArgs): Promise<FriendsPageData> {
  const session = context.get(sessionContext);
  const { signIn } = accountState(session, (await authClient()) !== null);
  if (signIn !== "signed-in" || !session) return { view: signIn === "unavailable" ? "unavailable" : "signed-out" };
  const profile = await createServices(env).social.profileOf(session.accountId);
  if (!profile) return { view: "name-step", name: suggestedDisplayName(session.name) };
  return profilePage(profile, await createServices(env).social.countFollowing(session.accountId));
}

/**
 * Starting Friends with the name chosen, or following someone by code, answering with the whole page. The Friends
 * guard has checked where the form came from, and the limits.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent === "start") return start(accountId, String(form.get("name") ?? ""));
  if (intent === "follow") return follow(accountId, String(form.get("code") ?? ""));
  return refuseUnknownFriendsChange();
}

async function start(accountId: string, typedName: string) {
  const started = await createServices(env).social.startFriends(accountId, typedName, new Date());
  if ("profile" in started) return profilePage(started.profile, 0);
  // A name too long to be anyone's isn't sent back to the page.
  const name = typedName.length > MOST_TYPED_NAME_LENGTH ? "" : typedName;
  return data<FriendsPageData>({ view: "name-step", name, problem: started.problem }, { status: 400 });
}

async function follow(accountId: string, typedCode: string) {
  const { social } = createServices(env);
  const answer = await social.followByCode(accountId, typedCode, new Date());
  const [profile, following] = await Promise.all([social.profileOf(accountId), social.countFollowing(accountId)]);
  if (!profile) return data<FriendsPageData>({ view: "name-step", name: "", problem: answer.message }, { status: 400 });
  const code = answer.isProblem ? typedCode.slice(0, 20) : "";
  const page = { ...profilePage(profile, following), follow: { ...answer, code } };
  return data<FriendsPageData>(page, { status: answer.isProblem ? 400 : 200 });
}

function profilePage({ displayName, friendCode }: FriendsProfile, following: number): FriendsPageData {
  return { view: "profile", displayName, friendCode, following };
}

export default function FriendsPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: FriendsPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "name-step" && <NameStep name={page.name} problem={page.problem} />}
      {page.view === "profile" && (
        <div className="grid gap-4">
          <YourFriendCode displayName={page.displayName} friendCode={page.friendCode} />
          <AddAFriend following={page.following} result={page.follow} />
        </div>
      )}
    </>
  );
}
