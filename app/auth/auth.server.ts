import type { AuthClient } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";

let auth: Promise<AuthClient | null> | undefined;

/**
 * The client for signing in with the Questionable Focus account, or null where sign-in is off: production until it
 * goes live (`AUTH_ISSUER` is empty; PLAN.md §1.7 has the go-live steps), or settings that aren't right. The client
 * itself only loads where sign-in is on.
 */
export async function authClient(): Promise<AuthClient | null> {
  const issuer = env.AUTH_ISSUER;
  const clientSecret = issuer ? clientSecretFor(issuer) : undefined;
  if (!issuer || !clientSecret) return null;
  auth ??= createdClient(issuer, clientSecret);
  return auth;
}

/** The auth client, for the sign-in routes: where sign-in is off, they answer 503. */
export async function requireAuthClient(): Promise<AuthClient> {
  const client = await authClient();
  if (!client) throw new Response("Signing in isn't available here", { status: 503 });
  return client;
}

/** The Worker secret, or on local runs (a localhost issuer only) the one in .dev.vars. */
function clientSecretFor(issuer: string): string | undefined {
  if (env.DAILIES_CLIENT_SECRET) return env.DAILIES_CLIENT_SECRET;
  const isLocal = URL.parse(issuer)?.hostname === "localhost";
  return (isLocal && env.LOCAL_DAILIES_CLIENT_SECRET) || undefined;
}

/** The client, or null (logged) when a setting is wrong, so a mistake turns sign-in off rather than every page. */
async function createdClient(issuer: string, clientSecret: string): Promise<AuthClient | null> {
  try {
    const { createAuthClient } = await import("@questionablefocus/auth-client");
    return createAuthClient({ issuer, clientId: "dailies", clientSecret });
  } catch (error) {
    console.error("Signing in is off: the auth client's settings are wrong", error);
    return null;
  }
}
