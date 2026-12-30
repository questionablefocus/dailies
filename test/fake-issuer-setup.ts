import { startFakeIssuer } from "@questionablefocus/auth-client/testing/node";
import type { TestProject } from "vitest/node";

import { fakeDailiesApp, WORKER_TESTS_ORIGIN } from "./fake-dailies-app";

/** Starts the auth client's fake auth service in Node, for the Worker tests to sign in with. */
export default async function startTheFakeIssuer(project: TestProject) {
  const app = fakeDailiesApp(WORKER_TESTS_ORIGIN);
  const fakeIssuer = await startFakeIssuer({ apps: [app] });
  project.provide("fakeIssuer", { url: fakeIssuer.issuer, clientSecret: app.clientSecret });
  return () => fakeIssuer.close();
}
