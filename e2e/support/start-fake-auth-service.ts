/**
 * Runs the auth client's fake auth service for the end-to-end tests, as one of Playwright's web servers (see
 * playwright.config.ts for the command). It signs in anyone as anyone, so it only ever runs on localhost.
 */
import { startFakeIssuer } from "@questionablefocus/auth-client/testing/node";

import { fakeAuthService } from "./fake-auth-service";

const appUrl = process.argv[2];
if (!appUrl) throw new Error("Pass Dailies' URL, such as http://localhost:4180");
const { port, clientSecret } = fakeAuthService(appUrl);

await startFakeIssuer({
  port,
  apps: [{ clientId: "dailies", clientSecret, redirectUris: [new URL("/auth/callback", appUrl).href] }],
});
