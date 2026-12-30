/** The fake auth service the end-to-end tests sign in with: where it runs and the secret it shares with Dailies. */
export function fakeAuthService(appUrl: string) {
  const port = Number(new URL(appUrl).port) + 1;
  return {
    url: `http://localhost:${port}`,
    port,
    /** A test-only value, never the production secret. */
    clientSecret: "dailies-secret-for-the-end-to-end-tests-only-0123456789",
  };
}
