import { type AuthClient, createAuthClient } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";

let auth: AuthClient | undefined;

/**
 * The client for signing in with the Questionable Focus account, or null where sign-in isn't set up: production until
 * it goes live (PLAN.md, "Signing in"), and anywhere `AUTH_ISSUER` or `DAILIES_CLIENT_SECRET` is missing.
 */
export function authClient(): AuthClient | null {
  if (!env.AUTH_ISSUER || !env.DAILIES_CLIENT_SECRET) return null;
  auth ??= createdAuthClient(env.AUTH_ISSUER, env.DAILIES_CLIENT_SECRET);
  return auth ?? null;
}

/**
 * The client, or undefined (logged) when the settings are wrong, such as an issuer that isn't an `https` origin or a
 * short secret: a mistake at go-live then turns off signing in rather than every page.
 */
function createdAuthClient(issuer: string, clientSecret: string): AuthClient | undefined {
  try {
    return createAuthClient({ issuer, clientId: "dailies", clientSecret });
  } catch (error) {
    console.error("Signing in is off: the auth client's settings are wrong", error);
    return undefined;
  }
}

/** The auth client, for the sign-in routes: where sign-in isn't set up, they answer 503. */
export function requireAuthClient(): AuthClient {
  const client = authClient();
  if (!client) throw new Response("Signing in isn't available here", { status: 503 });
  return client;
}
