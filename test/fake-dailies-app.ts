/**
 * Dailies as the auth client's fake auth service knows it, for the Worker tests and the end-to-end tests, with Dailies
 * at `origin`. No Node or Worker imports, so both can use it. The secret is a test-only value, never production's.
 */
export function fakeDailiesApp(origin: string) {
  return {
    clientId: "dailies",
    clientSecret: "dailies-secret-for-the-tests-only-0123456789",
    redirectUris: [new URL("/auth/callback", origin).href],
  };
}

/** Where the Worker tests ask for Dailies. */
export const WORKER_TESTS_ORIGIN = "https://dailies.test";
