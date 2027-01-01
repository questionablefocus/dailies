import { env } from "cloudflare:workers";
import { data } from "react-router";

import { findGame } from "../../games/catalog";
import { type Board, type BoardView, leaderboardFor } from "../../server/friends/leaderboard";
import { playerTimeZone, playerToday } from "../../server/players/local-date";
import { createServices } from "../../server/services";
import { nameToShowBack, suggestedDisplayName } from "../../server/social/display-name";
import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { ChangeAnswer, FriendProfile } from "../../server/social/social";
import { AddAFriend, type FollowAnswerShown } from "../friends/AddAFriend";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { Leaderboard } from "../friends/Leaderboard";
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
  | { view: "profile"; displayName: string; friendCode: string; board: Board; follow?: FollowAnswerShown };

export async function loader({ request, context }: Route.LoaderArgs): Promise<FriendsPageData> {
  const visitor = await friendsVisitor(context, (_, accountId) => boardFor(request, accountId));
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
  if (intent === "start") return start(request, session.accountId, String(form.get("name") ?? ""));
  if (intent === "follow") {
    return follow(request, session.accountId, session.name, String(form.get("code") ?? ""));
  }
  refuseUnknownFriendsChange();
}

/**
 * This week's board for the account, in the view the URL asks for (`?game=word-guess`, or every game), judged by the
 * viewer's own today.
 */
function boardFor(request: Request, accountId: string): Promise<Board> {
  const now = new Date();
  const today = playerToday(playerTimeZone(request), now);
  return leaderboardFor(createServices(env), { accountId, today }, boardViewAsked(request), now);
}

function boardViewAsked(request: Request): BoardView {
  const game = findGame(new URL(request.url).searchParams.get("game") ?? "");
  return game ? game.slug : "all";
}

async function start(request: Request, accountId: string, typedName: string) {
  const started = await createServices(env).social.startFriends(accountId, typedName, new Date());
  const name = nameToShowBack(typedName);
  switch (started.kind) {
    case "started":
      return profilePage(started.profile, await boardFor(request, accountId));
    case "refused-name":
      return data<FriendsPageData>({ view: "name-step", name, problem: started.problem }, 400);
    case "left-too-recently":
      // A page message: the name is fine, it's the start that's too soon.
      return data<FriendsPageData>({ view: "name-step", name, answer: started.answer }, 400);
  }
}

async function follow(request: Request, accountId: string, accountName: string | null, typedCode: string) {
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
    ...profilePage(result.profile, await boardFor(request, accountId)),
    follow: { ...answer, code, id: crypto.randomUUID() },
  };
  return data<FriendsPageData>(page, { status: answer.isProblem ? 400 : 200 });
}

function profilePage({ displayName, friendCode }: FriendProfile, board: Board): FriendsPageData {
  return { view: "profile", displayName, friendCode, board };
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
          <Leaderboard board={page.board} />
          <YourFriendCode displayName={page.displayName} friendCode={page.friendCode} />
          <AddAFriend following={page.board.following} result={page.follow} />
        </div>
      )}
    </>
  );
}
