import { type AuthClient, createAuthClient } from "@questionablefocus/auth-client";
import { env } from "cloudflare:workers";

let auth: AuthClient | undefined;

/**
 * The client for signing in with the Questionable Focus account, or null where sign-in isn't set up: production until
 * it goes live (PLAN.md, "Signing in"), and anywhere `AUTH_ISSUER` or `DAILIES_CLIENT_SECRET` is missing.
 */
export function authClient(): AuthClient | null {
  if (!env.AUTH_ISSUER || !env.DAILIES_CLIENT_SECRET) return null;
  auth ??= createAuthClient({
    issuer: env.AUTH_ISSUER,
    clientId: "dailies",
    clientSecret: env.DAILIES_CLIENT_SECRET,
  });
  return auth;
}

/** The auth client, for the sign-in routes: where sign-in isn't set up, they answer 503. */
export function requireAuthClient(): AuthClient {
  const client = authClient();
  if (!client) throw new Response("Signing in isn't available here", { status: 503 });
  return client;
}
