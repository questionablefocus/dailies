import { env } from "cloudflare:workers";
import { data } from "react-router";

import { createServices } from "../../server/services";
import { nameToShowBack, suggestedDisplayName } from "../../server/social/display-name";
import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { ChangeAnswer, FriendProfile } from "../../server/social/social";
import { AddAFriend, type FollowAnswerShown } from "../friends/AddAFriend";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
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
  | SignedOutPage
  | { view: "name-step"; name: string; problem?: string; answer?: ChangeAnswer }
  | { view: "profile"; displayName: string; friendCode: string; following: number; follow?: FollowAnswerShown };

export async function loader({ context }: Route.LoaderArgs): Promise<FriendsPageData> {
  const visitor = await friendsVisitor(context, (social, accountId) => social.countFollowing(accountId));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "name-step", name: suggestedDisplayName(visitor.session.name) };
  return profilePage(visitor.profile, visitor.pageData);
}

/**
 * Starting Friends with the name chosen, or following someone by code, answering with the whole page. The Friends
 * guard has checked where the form came from, and the limits.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const session = accountMakingTheChange(context);
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent === "start") return start(session.accountId, String(form.get("name") ?? ""));
  if (intent === "follow") return follow(session.accountId, session.name, String(form.get("code") ?? ""));
  refuseUnknownFriendsChange();
}

async function start(accountId: string, typedName: string) {
  const started = await createServices(env).social.startFriends(accountId, typedName, new Date());
  const name = nameToShowBack(typedName);
  switch (started.kind) {
    case "started":
      return profilePage(started.profile, started.following);
    case "refused-name":
      return data<FriendsPageData>({ view: "name-step", name, problem: started.problem }, 400);
    case "left-too-recently":
      // A page message: the name is fine, it's the start that's too soon.
      return data<FriendsPageData>({ view: "name-step", name, answer: started.answer }, 400);
  }
}

async function follow(accountId: string, accountName: string | null, typedCode: string) {
  const result = await createServices(env).social.followByCode(accountId, typedCode, new Date());
  if (result.kind === "not-started") {
    const page: FriendsPageData = {
      view: "name-step",
      name: suggestedDisplayName(accountName),
      problem: "Choose your name first.",
    };
    return data<FriendsPageData>(page, { status: 400 });
  }
  const { answer } = result;
  // The code stays in the box when there's something to fix, unless it's too long to be anyone's.
  const code = answer.isProblem && typedCode.length <= MOST_TYPED_CODE_LENGTH ? typedCode : "";
  const page = {
    ...profilePage(result.profile, result.following),
    follow: { ...answer, code, id: crypto.randomUUID() },
  };
  return data<FriendsPageData>(page, { status: answer.isProblem ? 400 : 200 });
}

function profilePage({ displayName, friendCode }: FriendProfile, following: number): FriendsPageData {
  return { view: "profile", displayName, friendCode, following };
}

export default function FriendsPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: FriendsPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "name-step" && <NameStep name={page.name} problem={page.problem} answer={page.answer} />}
      {page.view === "profile" && (
        <div className="grid gap-4">
          <YourFriendCode displayName={page.displayName} friendCode={page.friendCode} />
          <AddAFriend following={page.following} result={page.follow} />
        </div>
      )}
    </>
  );
}
