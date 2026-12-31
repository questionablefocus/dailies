/**
 * Cookies from before they took the __Host- prefix, still read while browsers may hold them under their old names.
 * Each is removed once the last cookie set under its old name (400 days, set up to the day of its switch) has expired.
 */
import { readCookie, readPlayerId } from "./player-cookie";

/** Remove after 2028-02-03 (400 days after the switch on 2026-12-30; move it on if the deploy slips). */
const LEGACY_TIME_ZONE_COOKIE = "dailies_tz";

/**
 * Remove after 2028-02-03 (400 days after the switch on 2026-12-30; move it on if the deploy slips), with what only it
 * needs: `legacyPlayerId`, `legacyCookieMigration`, `PLAYER_COOKIE_CUTOVER`, the repository's `isStored`, the
 * Plays service's `hasPlayedBefore` (and Players' dependency on it), and the `createPlayerIdentity` factory, leaving
 * `identify` a plain function that is no longer async.
 */
const LEGACY_PLAYER_COOKIE = "dailies_player";

/**
 * When the player cookie took the __Host- prefix. Only players who played before then can be named by the old cookie:
 * the old, unprefixed cookie can be set from another subdomain, before then every cookieless visit stored a player
 * (crawlers too), and since then anyone can store a player and play under an ID of their choosing. A play started
 * before the cutover can't be made now, so the set of IDs the old cookie can bring back only shrinks.
 */
export const PLAYER_COOKIE_CUTOVER = "2026-12-29T19:30:00Z";

export interface PlayerLookups {
  isStored(playerId: string): Promise<boolean>;
  hasPlayedBefore(playerId: string, instant: string): Promise<boolean>;
}

/** The time zone in the old cookie, for a browser that hasn't set the __Host- one yet. */
export function legacyTimeZone(request: Request): string | undefined {
  return readCookie(request, LEGACY_TIME_ZONE_COOKIE);
}

/** Inline script that expires the old time zone cookie. */
export const legacyTimeZoneCookieExpiryScript = `document.cookie="${LEGACY_TIME_ZONE_COOKIE}=;path=/;max-age=0"`;

/**
 * The player named by the old cookie, when they're the one to recognise: they played before the cutover, and there's
 * no __Host- cookie or it names nobody stored.
 */
export async function legacyPlayerId(
  request: Request,
  cookiePlayerId: string | undefined,
  lookups: PlayerLookups,
): Promise<string | undefined> {
  const legacyId = readPlayerId(request, LEGACY_PLAYER_COOKIE);
  if (legacyId === undefined || legacyId === cookiePlayerId) return undefined;
  if (cookiePlayerId !== undefined && (await lookups.isStored(cookiePlayerId))) return undefined;
  if (!(await lookups.hasPlayedBefore(legacyId, PLAYER_COOKIE_CUTOVER))) return undefined;
  return legacyId;
}

/**
 * Expires the old player cookie whenever it's sent, so a browser is only looked up by it once. When its player is the
 * one recognised, the identity is reissued under the __Host- name in the same response.
 */
export function legacyCookieMigration(request: Request): string[] {
  if (readCookie(request, LEGACY_PLAYER_COOKIE) === undefined) return [];
  return [`${LEGACY_PLAYER_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`];
}
