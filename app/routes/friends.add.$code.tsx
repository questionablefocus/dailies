import { env } from "cloudflare:workers";
import { data, Form, Link, useNavigation } from "react-router";

import { createServices } from "../../server/services";
import { suggestedDisplayName } from "../../server/social/display-name";
import { readTypedCode } from "../../server/social/friend-codes";
import type { ChangeAnswer } from "../../server/social/social";
import { CARD_CLASS, PRIMARY_BUTTON_CLASS } from "../friends/classes";
import { changeAsked, nameStepAfter, nameStepFirst, type NameStepPage } from "../friends/friends-changes.server";
import { accountMakingTheChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsAnswer } from "../friends/FriendsAnswer";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { InviteAFriend } from "../friends/InviteAFriend";
import { NameStep } from "../friends/NameStep";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.add.$code";

/** What a link preview shows, and the page's title: never a name, which a forged link could put on anyone's code. */
const TITLE = "Follow a friend on Dailies";

export function meta(): Route.MetaDescriptors {
  return [{ title: TITLE }, { property: "og:title", content: TITLE }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** What an invite link shows; its loader and its actions answer with one of these. */
type InvitePageData =
  | SignedOutPage
  | NameStepPage
  | { view: "follow"; answer?: ChangeAnswer }
  | { view: "your-link"; friendCode: string };

/**
 * An invite link, `/friends/add/<code>` (PLAN.md §1.9 "Invite links"). Its page never looks the code up, so opening a
 * link costs nothing for it: it reads only the visitor's own profile, to tell their own link from a friend's. Only
 * Follow does, as a follow by code.
 */
export async function loader({ context, params }: Route.LoaderArgs): Promise<InvitePageData> {
  const visitor = await friendsVisitor(context, async () => undefined);
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "name-step", name: suggestedDisplayName(visitor.session.name) };
  const typed = readTypedCode(params.code);
  const yours = typed.kind === "code" && typed.code === visitor.profile.friendCode;
  return yours ? { view: "your-link", friendCode: typed.code } : { view: "follow" };
}

/**
 * Follow, as a follow by the link's code with the same limits as a typed one, answering in place; or, for an account
 * without a profile, starting Friends with the name chosen and then following.
 */
export async function action({ request, context, params }: Route.ActionArgs) {
  const session = accountMakingTheChange(context);
  const form = await request.formData();
  const follow = () => followTheLink(session.accountId, session.name, params.code);
  const startAndFollow = () => startThenFollow(session.accountId, session.name, params.code, form.get("name"));
  return changeAsked({ follow, "start-and-follow": startAndFollow }, form.get("intent"))();
}

async function followTheLink(accountId: string, accountName: string | null, code: string) {
  const followed = await createServices(env).social.followByCode(accountId, code, new Date(), { via: "link" });
  if (followed.kind === "not-started") return nameStepFirst(accountName);
  const { answer } = followed;
  return data<InvitePageData>({ view: "follow", answer }, answer.isProblem ? 400 : 200);
}

async function startThenFollow(accountId: string, accountName: string | null, code: string, name: unknown) {
  const typedName = String(name ?? "");
  const started = await createServices(env).social.startFriends(accountId, typedName, new Date());
  if (started.kind !== "started") return nameStepAfter(started, typedName);
  return followTheLink(accountId, accountName, code);
}

export default function InvitePage({ loaderData, actionData }: Route.ComponentProps) {
  const page: InvitePageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && (
        <FriendsSignedOut
          signIn={page.view}
          message="Sign in to follow your friend on Dailies."
          signInLabel="Sign in"
        />
      )}
      {page.view === "name-step" && (
        <NameStep name={page.name} problem={page.problem} answer={page.answer} mode="start-and-follow" />
      )}
      {page.view === "follow" && <FollowFromTheLink answer={page.answer} />}
      {page.view === "your-link" && (
        <section className={CARD_CLASS}>
          <p className="mb-3">This is your invite link.</p>
          <InviteAFriend friendCode={page.friendCode} />
        </section>
      )}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Go to Friends
      </Link>
    </>
  );
}

/** Follow, before it's pressed, and what it answered after: the page names nobody until it has followed them. */
function FollowFromTheLink({ answer }: { answer?: ChangeAnswer }) {
  const submitting = useNavigation().state === "submitting";
  const followed = answer !== undefined && !answer.isProblem;
  return (
    <section className={CARD_CLASS}>
      {answer && <FriendsAnswer answer={answer} className="mb-3" />}
      {!followed && (
        <Form method="post">
          <p>Follow the friend who sent you this link.</p>
          <input type="hidden" name="intent" value="follow" />
          <button type="submit" disabled={submitting} className={`mt-3 ${PRIMARY_BUTTON_CLASS}`}>
            Follow
          </button>
        </Form>
      )}
    </section>
  );
}
