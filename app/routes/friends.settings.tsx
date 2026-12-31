import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { createServices } from "../../server/services";
import { nameToShowBack } from "../../server/social/display-name";
import type { ChangeAnswer, FriendProfile } from "../../server/social/social";
import { accountMakingTheChange, refuseUnknownFriendsChange } from "../friends/friends-guard.server";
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
  const visitor = await friendsVisitor(context);
  if (visitor.kind === "signed-out") return visitor.page;
  if (visitor.kind === "not-started") return { view: "not-started" };
  return settingsPage(request, visitor.profile);
}

/** Renaming, New code or leaving Friends, each answering with the whole page. */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent === "rename") return rename(request, accountId, String(form.get("name") ?? ""));
  if (intent === "new-code") return newCode(request, accountId);
  if (intent === "leave") return leave(accountId);
  refuseUnknownFriendsChange();
}

async function rename(request: Request, accountId: string, typedName: string) {
  const change = await createServices(env).social.rename(accountId, typedName);
  if (change.kind === "not-started") return notStarted();
  const { profile, answer } = change;
  if (!answer.isProblem) return data<SettingsPageData>(settingsPage(request, profile, { answer }));
  const refused = { nameInTheBox: nameToShowBack(typedName), nameProblem: answer.message };
  return data<SettingsPageData>(settingsPage(request, profile, refused), 400);
}

async function newCode(request: Request, accountId: string) {
  const change = await createServices(env).social.newCode(accountId, new Date());
  if (change.kind === "not-started") return notStarted();
  const { profile, answer } = change;
  return data<SettingsPageData>(settingsPage(request, profile, { answer }), answer.isProblem ? 400 : 200);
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
  shown: Partial<Pick<SettingsShown, "nameInTheBox" | "nameProblem" | "answer">> = {},
): SettingsPageData {
  const confirmLeave = new URL(request.url).searchParams.has("leave");
  return { view: "settings", displayName, friendCode, confirmLeave, nameInTheBox: displayName, ...shown };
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
