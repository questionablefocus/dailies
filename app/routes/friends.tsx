import { env } from "cloudflare:workers";
import { data, redirect } from "react-router";

import { findGame } from "../../games/catalog";
import { type Board, type BoardView, boardFor } from "../../server/friends/leaderboard";
import { playerTimeZone, playerToday } from "../../server/players/local-date";
import { createServices } from "../../server/services";
import { nameToShowBack, suggestedDisplayName } from "../../server/social/display-name";
import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { ChangeAnswer, FollowedAccount, FriendProfile } from "../../server/social/social";
import { AddAFriend, type FollowAnswerShown } from "../friends/AddAFriend";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { inviteLinkPath } from "../friends/InviteAFriend";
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
  | {
      view: "profile";
      displayName: string;
      friendCode: string;
      inviteUrl: string;
      board: Board;
      follow?: FollowAnswerShown;
    };

/**
 * The page for whoever's visiting. The people followed are read with the profile (none for the name step, which reads
 * and writes nothing else), then, for a profile, everyone's standings for the board. A `?game` that isn't a game goes
 * back to the board of every game.
 */
export async function loader({ request, context }: Route.LoaderArgs): Promise<FriendsPageData> {
  const view = boardViewAsked(request);
  if (view === undefined) throw redirect("/friends");
  const visitor = await friendsVisitor(context, (social, accountId) => social.followedAccounts(accountId));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "name-step", name: suggestedDisplayName(visitor.session.name) };
  const { session, profile, pageData: followed } = visitor;
  return profilePage(request, profile, await boardOf(request, session.accountId, profile, followed));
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
 * viewer's own today: `followed` as read already, or read now.
 */
async function boardOf(
  request: Request,
  accountId: string,
  { displayName }: FriendProfile,
  followed?: readonly FollowedAccount[],
): Promise<Board> {
  const now = new Date();
  const today = playerToday(playerTimeZone(request), now);
  const services = createServices(env);
  const people = followed ?? (await services.social.followedAccounts(accountId));
  return boardFor(services.stats, people, { accountId, displayName, today }, boardViewAsked(request) ?? "all", now);
}

/** The board the URL asks for: one game's (`?game=`, in any case), every game's, or undefined for one that isn't a game. */
function boardViewAsked(request: Request): BoardView | undefined {
  const asked = new URL(request.url).searchParams.get("game");
  if (asked === null) return "all";
  return findGame(asked.toLowerCase())?.slug;
}

async function start(request: Request, accountId: string, typedName: string) {
  const started = await createServices(env).social.startFriends(accountId, typedName, new Date());
  const name = nameToShowBack(typedName);
  switch (started.kind) {
    case "started":
      return profilePage(request, started.profile, await boardOf(request, accountId, started.profile));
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
    ...profilePage(request, result.profile, await boardOf(request, accountId, result.profile)),
    follow: { ...answer, code, id: crypto.randomUUID() },
  };
  return data<FriendsPageData>(page, { status: answer.isProblem ? 400 : 200 });
}

function profilePage(request: Request, { displayName, friendCode }: FriendProfile, board: Board): FriendsPageData {
  const inviteUrl = new URL(inviteLinkPath(friendCode), request.url).href;
  return { view: "profile", displayName, friendCode, inviteUrl, board };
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
          <YourFriendCode displayName={page.displayName} friendCode={page.friendCode} inviteUrl={page.inviteUrl} />
          <AddAFriend following={page.board.following} result={page.follow} />
        </div>
      )}
    </>
  );
}
