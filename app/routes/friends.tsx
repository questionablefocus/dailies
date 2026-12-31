import { env } from "cloudflare:workers";
import { data } from "react-router";

import { createServices } from "../../server/services";
import { MOST_TYPED_NAME_LENGTH, suggestedDisplayName } from "../../server/social/display-name";
import { accountState } from "../auth/account";
import { authClient } from "../auth/auth.server";
import { sessionContext } from "../auth/session-context";
import { accountMakingTheChange } from "../friends/friends-guard.server";
import { FriendsSignedOut } from "../friends/FriendsSignedOut";
import { NameStep } from "../friends/NameStep";
import { noReloadAfterAChange } from "../friends/no-reload-after-a-change";
import { YourFriendCode } from "../friends/YourFriendCode";
import type { Route } from "./+types/friends";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Friends | Dailies" }];
}

export const shouldRevalidate = noReloadAfterAChange;

export async function loader({ context }: Route.LoaderArgs) {
  const session = context.get(sessionContext);
  const { signIn } = accountState(session, (await authClient()) !== null);
  if (signIn !== "signed-in" || !session) return { view: signIn } as const;
  const profile = await createServices(env).social.profileOf(session.accountId);
  if (!profile) return { view: "name-step", suggestedName: suggestedDisplayName(session.name) } as const;
  return { view: "profile", displayName: profile.displayName, friendCode: profile.friendCode } as const;
}

/**
 * Starting Friends with the name chosen, answering with the new profile for the page to show, as Friends pages don't
 * reload after their own changes. The Friends guard has checked where the form came from, and the limits.
 */
export async function action({ request, context }: Route.ActionArgs) {
  const { accountId } = accountMakingTheChange(context);
  const form = await request.formData();
  if (form.get("intent") !== "start") throw new Response("Unknown change", { status: 422 });
  const typedName = String(form.get("name") ?? "");
  const started = await createServices(env).social.startFriends(accountId, typedName, new Date());
  if ("problem" in started) {
    // A name too long to be anyone's isn't sent back to the page.
    const nameToKeep = typedName.length > MOST_TYPED_NAME_LENGTH ? "" : typedName;
    return data({ problem: started.problem, typedName: nameToKeep }, { status: 400 });
  }
  const { displayName, friendCode } = started.profile;
  return { started: { displayName, friendCode } };
}

export default function FriendsPage({ loaderData, actionData }: Route.ComponentProps) {
  const refused = actionData && "problem" in actionData ? actionData : undefined;
  const yourProfile =
    actionData && "started" in actionData ? actionData.started : loaderData.view === "profile" ? loaderData : undefined;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      {(loaderData.view === "signed-out" || loaderData.view === "unavailable") && (
        <FriendsSignedOut signIn={loaderData.view} />
      )}
      {yourProfile ? (
        <YourFriendCode displayName={yourProfile.displayName} friendCode={yourProfile.friendCode} />
      ) : (
        loaderData.view === "name-step" && (
          <NameStep name={refused?.typedName ?? loaderData.suggestedName} problem={refused?.problem} />
        )
      )}
    </>
  );
}
