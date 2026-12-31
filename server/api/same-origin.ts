/**
 * For page actions that change something: throws a 403 unless the request's `Origin` is the site's own, so another
 * site's form can't post as the player (on top of the session cookie being `SameSite=Lax`). Browsers send `Origin`
 * with every POST, so a request without one is refused too.
 */
export function refuseCrossOrigin(request: Request): void {
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    throw new Response("This form can only be sent from Dailies", { status: 403 });
  }
}
