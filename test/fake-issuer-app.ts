/** Dailies as the fake auth service knows it in the Worker tests: no Node imports, so the tests can use it too. */
export const TEST_APP = {
  clientId: "dailies",
  clientSecret: "dailies-secret-for-the-worker-tests-only-0123456789",
  redirectUris: ["https://dailies.test/auth/callback"],
};
