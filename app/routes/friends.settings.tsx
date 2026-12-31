import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { createServices } from "../../server/services";
import { MOST_TYPED_NAME_LENGTH } from "../../server/social/display-name";
import type { FollowAnswer, SettingsChange } from "../../server/social/social";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
import { friendsVisitor, type SignedOutPage } from "../friends/friends-visitor.server";
import { FriendsAnswer } from "../friends/FriendsAnswer";
import { FriendsSettings } from "../friends/FriendsSettings";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import type { Route } from "./+types/friends.settings";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Settings | Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

/** Settings as the page shows them: the name (or the one typed, if refused), the code, and Leave's confirmation. */
type SettingsShown = {
  view: "settings";
  displayName: string;
  friendCode: string;
  confirmLeave: boolean;
  answer?: FollowAnswer;
};

/** What `/friends/settings` shows; its loader and its action answer with one of these. */
type SettingsPageData = SignedOutPage | { view: "not-started"; answer?: FollowAnswer } | SettingsShown;

/** Leave Friends asks first: its button links to `?leave`, which shows the confirmation. */
function confirmingLeave(request: Request): boolean {
  return new URL(request.url).searchParams.has("leave");
}

export async function loader({ request, context }: Route.LoaderArgs): Promise<SettingsPageData> {
  const visitor = await friendsVisitor(context, async () => undefined);
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "not-started" };
  const { displayName, friendCode } = visitor.profile;
  return { view: "settings", displayName, friendCode, confirmLeave: confirmingLeave(request) };
}

/** Renaming, New code or leaving Friends, answering with the whole page. */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent !== "rename" && intent !== "new-code" && intent !== "leave") refuseUnknownFriendsChange();
  const { social } = createServices(env);
  if (intent === "leave") {
    if ((await social.leave(accountId, new Date())) === "not-started") return notStarted();
    const answer = { message: "You've left Friends. You can start again a day from now.", isProblem: false };
    return data<SettingsPageData>({ view: "not-started", answer });
  }
  const typedName = String(form.get("name") ?? "");
  const change =
    intent === "rename" ? await social.rename(accountId, typedName) : await social.newCode(accountId, new Date());
  return settingsPage(change, intent === "rename" ? typedName : undefined);
}

function notStarted() {
  return data<SettingsPageData>({ view: "not-started" }, 400);
}

/** The page after a rename or New code; a refused name stays in the box, unless it's too long to be anyone's. */
function settingsPage(change: SettingsChange, typedName: string | undefined) {
  if (change.kind === "not-started") return notStarted();
  const { profile, answer } = change;
  const keepTyped = answer.isProblem && typedName !== undefined && typedName.length <= MOST_TYPED_NAME_LENGTH;
  const page: SettingsShown = {
    view: "settings",
    displayName: keepTyped ? typedName : profile.displayName,
    friendCode: profile.friendCode,
    confirmLeave: false,
    answer,
  };
  return data<SettingsPageData>(page, answer.isProblem ? 400 : 200);
}

export default function SettingsPage({ loaderData, actionData }: Route.ComponentProps) {
  const page: SettingsPageData = actionData ?? loaderData;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Settings</h1>
      {(page.view === "signed-out" || page.view === "unavailable") && <FriendsSignedOut signIn={page.view} />}
      {page.view === "not-started" &&
        (page.answer ? <FriendsAnswer answer={page.answer} /> : <p>Choose your name on Friends first.</p>)}
      {page.view === "settings" && <FriendsSettings {...page} />}
      <Link to="/friends" className="mt-4 inline-flex min-h-11 items-center font-medium underline">
        Back to Friends
      </Link>
    </>
  );
}
