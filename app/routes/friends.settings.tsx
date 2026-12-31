import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { createServices, type Services } from "../../server/services";
import { nameToShowBack } from "../../server/social/display-name";
import {
  type BlockedPerson,
  type ChangeAnswer,
  type FriendProfile,
  NOT_IN_YOUR_LIST,
  type SettingsChange,
} from "../../server/social/social";
import { changeAsked } from "../friends/friends-changes.server";
import { accountMakingTheChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsAnswer } from "../friends/FriendsAnswer";
import { FriendsSettings, type SettingsShown } from "../friends/FriendsSettings";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.settings";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Settings | Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** What `/friends/settings` shows; its loader and its actions answer with one of these. */
type SettingsPageData =
  | SignedOutPage
  | { view: "not-started" }
  | { view: "left"; answer: ChangeAnswer }
  | ({ view: "settings" } & SettingsShown);

export async function loader({ request, context }: Route.LoaderArgs): Promise<SettingsPageData> {
  const visitor = await friendsVisitor(context, (social, accountId) => social.blocked(accountId));
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "not-started" };
  return settingsPage(request, visitor.profile, visitor.pageData);
}

/** Renaming, New code, unblocking or leaving Friends, each answering with the whole page. */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const typedName = String(form.get("name") ?? "");
  const person = String(form.get("person") ?? "");
  const change = changeAsked(
    {
      rename: () =>
        settingsChanged(request, accountId, (social) => social.rename(accountId, typedName), refusedName(typedName)),
      "new-code": () => settingsChanged(request, accountId, (social) => social.newCode(accountId, new Date())),
      unblock: () => settingsChanged(request, accountId, (social) => social.unblock(accountId, person)),
      leave: () => leave(accountId),
    },
    form.get("intent"),
  );
  return change();
}

type Social = Services["social"];

type Shown = Partial<Pick<SettingsShown, "nameInTheBox" | "nameProblem" | "answer">>;

/**
 * A settings change, then the page with the Blocked list read again: the answer (400 when it's a problem, shown as
 * `shownFor` says), a 404 for someone not blocked, or the page asking for a name first.
 */
async function settingsChanged(
  request: Request,
  accountId: string,
  makeChange: (social: Social) => Promise<SettingsChange>,
  shownFor: (answer: ChangeAnswer) => Shown = (answer) => ({ answer }),
) {
  const { social } = createServices(env);
  const change = await makeChange(social);
  if (change.kind === "not-started") return notStarted();
  const blocked = await social.blocked(accountId);
  if (change.kind === "not-in-your-list") {
    return data<SettingsPageData>(settingsPage(request, change.profile, blocked, { answer: NOT_IN_YOUR_LIST }), 404);
  }
  const page = settingsPage(request, change.profile, blocked, shownFor(change.answer));
  return data<SettingsPageData>(page, change.answer.isProblem ? 400 : 200);
}

/** A refused name stays in the box, with its problem beside it; a saved one is the page's answer. */
function refusedName(typedName: string) {
  return (answer: ChangeAnswer): Shown =>
    answer.isProblem ? { nameInTheBox: nameToShowBack(typedName), nameProblem: answer.message } : { answer };
}

async function leave(accountId: string) {
  const left = await createServices(env).social.leave(accountId, new Date());
  if (left.kind === "not-started") return notStarted();
  return data<SettingsPageData>({ view: "left", answer: left.answer });
}

function notStarted() {
  return data<SettingsPageData>({ view: "not-started" }, 400);
}

/**
 * The settings for a profile, with Leave's confirmation when the URL asks for it (`?leave`, which Leave Friends links
 * to, and which the page's forms post back to).
 */
function settingsPage(
  request: Request,
  { displayName, friendCode }: FriendProfile,
  blocked: BlockedPerson[],
  shown: Shown = {},
): SettingsPageData {
  const confirmLeave = new URL(request.url).searchParams.has("leave");
  return { view: "settings", displayName, friendCode, blocked, confirmLeave, nameInTheBox: displayName, ...shown };
}

export default function SettingsPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: SettingsPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Settings</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "not-started" && <p>Choose your name on Friends first.</p>}
      {page.view === "left" && <FriendsAnswer answer={page.answer} />}
      {page.view === "settings" && <FriendsSettings {...page} />}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Back to Friends
      </Link>
    </>
  );
}
