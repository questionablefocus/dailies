import { env } from "cloudflare:workers";
import { data, redirect } from "react-router";

import { findGame } from "../../games/catalog";
import { type Board, type BoardView, boardFor } from "../../server/friends/leaderboard";
import { playerTimeZone, playerToday } from "../../server/players/local-date";
import { createServices } from "../../server/services";
import { suggestedDisplayName } from "../../server/social/display-name";
import { MOST_TYPED_CODE_LENGTH } from "../../server/social/friend-codes";
import type { FollowedAccount, FriendProfile } from "../../server/social/social";
import { AddAFriend, AddFriendsCard, type FollowAnswerShown } from "../friends/AddAFriend";
import { nameStepAfter, nameStepFirst, type NameStepPage } from "../friends/friends-changes.server";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { InviteAFriend } from "../friends/InviteAFriend";
import { Leaderboard } from "../friends/Leaderboard";
import { ManageFriends } from "../friends/ManageFriends";
import { NameStep } from "../friends/NameStep";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/**
 * Someone in Friends: their code, this week's board (none while they follow nobody, as there's no one to compare with)
 * and what following by code just answered, if they did.
 */
interface ProfilePageData {
  view: "profile";
  friendCode: string;
  board: Board | null;
  follow?: FollowAnswerShown;
}

/** What `/friends` shows. Its loader and its actions all answer with one of these, so the page is always whole. */
type FriendsPageData = SignedOutPage | NameStepPage | ProfilePageData;

/**
 * The page for whoever's visiting. The people followed are read with the profile (none for the name step, which reads
 * and writes nothing else), then, for a profile following someone, everyone's standings for the board. A `?game` that
 * isn't a game goes back to the board of every game.
 */
export async function loader({ request, context }: Route.LoaderArgs): Promise<FriendsPageData> {
  const view = boardViewAsked(request);
  if (view === undefined) throw redirect("/friends");
  const visitor = await friendsVisitor(context, (social, accountId) => social.followedAccounts(accountId));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "name-step", name: suggestedDisplayName(visitor.session.name) };
  const { session, profile, pageData: followed } = visitor;
  return profilePage(profile, await boardOf(request, session.accountId, profile, followed));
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
 * viewer's own today: `followed` as read already, or read now. None, and no standings read, while it follows nobody.
 */
async function boardOf(
  request: Request,
  accountId: string,
  { displayName }: FriendProfile,
  followed?: readonly FollowedAccount[],
): Promise<Board | null> {
  const now = new Date();
  const today = playerToday(playerTimeZone(request), now);
  const services = createServices(env);
  const people = followed ?? (await services.social.followedAccounts(accountId));
  if (people.length === 0) return null;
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
  if (started.kind !== "started") return nameStepAfter(started, typedName);
  return profilePage(started.profile, await boardOf(request, accountId, started.profile));
}

async function follow(request: Request, accountId: string, accountName: string | null, typedCode: string) {
  const result = await createServices(env).social.followByCode(accountId, typedCode, new Date());
  if (result.kind === "not-started") return nameStepFirst(accountName);
  const { answer } = result;
  // The code stays in the box when there's something to fix, unless it's too long to be anyone's.
  const code = answer.isProblem && typedCode.length <= MOST_TYPED_CODE_LENGTH ? typedCode : "";
  const page = {
    ...profilePage(result.profile, await boardOf(request, accountId, result.profile)),
    follow: { ...answer, code, id: crypto.randomUUID() },
  };
  return data<FriendsPageData>(page, { status: answer.isProblem ? 400 : 200 });
}

function profilePage({ friendCode }: FriendProfile, board: Board | null): ProfilePageData {
  return { view: "profile", friendCode, board };
}

export default function FriendsPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: FriendsPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "name-step" && <NameStep name={page.name} problem={page.problem} answer={page.answer} />}
      {page.view === "profile" && <ProfilePage page={page} />}
    </>
  );
}

/**
 * The board first, with a row to add a friend under it, and the rest quiet below; for someone who follows nobody yet,
 * adding and inviting friends first instead.
 */
function ProfilePage({ page: { board, friendCode, follow: followAnswer } }: { page: ProfilePageData }) {
  if (board === null) {
    return (
      <div className="grid gap-6">
        <AddFriendsCard friendCode={friendCode} result={followAnswer} />
        <ManageFriends friendCode={friendCode} following={0} />
      </div>
    );
  }
  return (
    <div className="grid gap-6">
      <Leaderboard board={board} />
      <AddAFriend result={followAnswer} />
      <ManageFriends
        friendCode={friendCode}
        following={board.following}
        invite={<InviteAFriend friendCode={friendCode} quiet />}
      />
    </div>
  );
}
