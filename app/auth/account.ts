import type { Session } from "@questionablefocus/auth-client";

/** What the header shows about signing in. */
export type AccountState =
  /** Signing in isn't set up here (previews, and local runs without a client secret): the header shows nothing about it. */
  { signIn: "unavailable" } | { signIn: "signed-out" } | { signIn: "signed-in"; name: string; picture: string | null };

export function accountState(session: Session | null, signInAvailable: boolean): AccountState {
  if (!signInAvailable) return { signIn: "unavailable" };
  if (!session) return { signIn: "signed-out" };
  return { signIn: "signed-in", name: session.name ?? session.email, picture: session.picture };
}
