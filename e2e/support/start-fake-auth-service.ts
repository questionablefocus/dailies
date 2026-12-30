/**
 * Runs the auth client's fake auth service for the end-to-end tests, as one of Playwright's web servers (see
 * playwright.config.ts for the command). It signs in anyone as anyone, so it only ever runs on localhost.
 */
import { startFakeIssuer } from "@questionablefocus/auth-client/testing/node";

import { fakeDailiesApp } from "../../test/fake-dailies-app";

const [appUrl, authServiceUrl] = process.argv.slice(2);
if (!appUrl || !authServiceUrl) throw new Error("Pass Dailies' URL and the fake auth service's URL");

await startFakeIssuer({ port: Number(new URL(authServiceUrl).port), apps: [fakeDailiesApp(appUrl)] });
