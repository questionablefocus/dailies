import { startFakeIssuer } from "@questionablefocus/auth-client/testing/node";
import type { TestProject } from "vitest/node";

import { TEST_APP } from "./fake-issuer-app";

/** Starts the auth client's fake auth service in Node, for the Worker tests to sign in with. */
export default async function startTheFakeIssuer(project: TestProject) {
  const fakeIssuer = await startFakeIssuer({ apps: [TEST_APP] });
  project.provide("fakeIssuerUrl", fakeIssuer.issuer);
  return () => fakeIssuer.close();
}
