/** A loader for the sign-out routes: signing out is a POST, so anything else is answered without an error in the logs. */
export function signOutIsPostOnly() {
  return new Response("Sign out with the account menu", { status: 405, headers: { Allow: "POST" } });
}
