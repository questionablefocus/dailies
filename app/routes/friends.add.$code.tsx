import { env } from "cloudflare:workers";
import { data, Form, Link, useNavigation } from "react-router";

import { createServices } from "../../server/services";
import { nameToShowBack, suggestedDisplayName } from "../../server/social/display-name";
import { readTypedCode } from "../../server/social/friend-codes";
import type { ChangeAnswer } from "../../server/social/social";
import { useSignInHref } from "../auth/sign-in-href";
import { CARD_CLASS } from "../friends/classes";
import { changeAsked } from "../friends/friends-changes.server";
import { accountMakingTheChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsAnswer } from "../friends/FriendsAnswer";
import { InviteAFriend, inviteLinkPath } from "../friends/InviteAFriend";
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
  | { view: "name-step"; name: string; problem?: string; answer?: ChangeAnswer }
  | { view: "follow"; answer?: ChangeAnswer }
  | { view: "your-link"; inviteUrl: string };

/**
 * An invite link, `/friends/add/<code>` (PLAN.md §1.9 "Invite links"). Its page never looks the code up, so opening a
 * link costs nothing for it: it reads only the visitor's own profile, to tell their own link from a friend's. Only
 * Follow does, as a follow by code.
 */
export async function loader({ request, context, params }: Route.LoaderArgs): Promise<InvitePageData> {
  const visitor = await friendsVisitor(context, async () => undefined);
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "name-step", name: suggestedDisplayName(visitor.session.name) };
  const typed = readTypedCode(params.code);
  if (typed.kind === "code" && typed.code === visitor.profile.friendCode) {
    return { view: "your-link", inviteUrl: new URL(inviteLinkPath(typed.code), request.url).href };
  }
  return { view: "follow" };
}

/**
 * Follow, as a follow by the link's code with the same limits as a typed one, answering in place; or, for an account
 * without a profile, starting Friends with the name chosen and then following.
 */
export async function action({ request, context, params }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const { social } = createServices(env);
  const follow = async () => {
    const followed = await social.followByCode(accountId, params.code, new Date(), { fromALink: true });
    if (followed.kind === "not-started") return notStarted();
    const { answer } = followed;
    return data<InvitePageData>({ view: "follow", answer }, answer.isProblem ? 400 : 200);
  };
  const change = changeAsked(
    {
      follow,
      "start-and-follow": async () => {
        const typedName = String(form.get("name") ?? "");
        const started = await social.startFriends(accountId, typedName, new Date());
        if (started.kind === "started") return follow();
        const name = nameToShowBack(typedName);
        const shown: InvitePageData =
          started.kind === "refused-name"
            ? { view: "name-step", name, problem: started.problem }
            : { view: "name-step", name, answer: started.answer };
        return data(shown, 400);
      },
    },
    form.get("intent"),
  );
  return change();
}

function notStarted() {
  return data<InvitePageData>({ view: "name-step", name: "", problem: "Choose your name first." }, 400);
}

export default function InvitePage({ loaderData, actionData }: Route.ComponentProps) {
  const page: InvitePageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <SignInToFollow signIn={page.view} />}
      {page.view === "name-step" && (
        <NameStep
          name={page.name}
          problem={page.problem}
          answer={page.answer}
          intent="start-and-follow"
          submitLabel="Follow"
        />
      )}
      {page.view === "follow" && <FollowFromTheLink answer={page.answer} />}
      {page.view === "your-link" && (
        <section className={CARD_CLASS}>
          <p className="mb-3">This is your invite link.</p>
          <InviteAFriend inviteUrl={page.inviteUrl} />
        </section>
      )}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Go to Friends
      </Link>
    </>
  );
}

function SignInToFollow({ signIn }: { signIn: SignedOutPage["view"] }) {
  const href = useSignInHref();
  return (
    <div className={CARD_CLASS}>
      <p>Sign in to follow your friend on Dailies.</p>
      {signIn === "signed-out" ? (
        <a
          href={href}
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-stone-900 px-5 font-medium text-white hover:bg-stone-700"
        >
          Sign in
        </a>
      ) : (
        <p className="mt-2 text-stone-600">Friends isn't available here.</p>
      )}
    </div>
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
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 min-h-11 rounded-full bg-stone-900 px-5 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
          >
            Follow
          </button>
        </Form>
      )}
    </section>
  );
}
