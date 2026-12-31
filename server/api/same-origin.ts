/**
 * Whether a request comes from the site's own pages: its `Origin` is the site's. Browsers send `Origin` with every
 * POST, so a change without one, or with another site's, didn't come from a form on Dailies. On top of the session
 * cookie being `SameSite=Lax`, this keeps another site's form from making changes as the player.
 */
export function isFromThisSite(request: Request): boolean {
  return request.headers.get("Origin") === new URL(request.url).origin;
}

/**
 * Whether a browser says a read was asked for by another site, such as an `<img>` on another page or a link followed
 * from one (`Sec-Fetch-Site`). Requests that don't say (other clients) are taken as the site's own.
 */
export function isAskedForByAnotherSite(request: Request): boolean {
  const site = request.headers.get("Sec-Fetch-Site");
  return site === "cross-site" || site === "same-site";
}
