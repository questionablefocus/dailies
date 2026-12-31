import { isUlid, newUlid } from "../shared/ulid";

/** The player's identity cookie. The __Host- prefix makes browsers insist on Secure, Path=/ and no Domain. */
export const PLAYER_COOKIE = "__Host-dailies_player";

export const PLAYER_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export function playerCookie(playerId: string): string {
  return `${PLAYER_COOKIE}=${playerId}; Path=/; Max-Age=${PLAYER_COOKIE_MAX_AGE_SECONDS}; HttpOnly; Secure; SameSite=Lax`;
}

/**
 * The cookie giving a device a fresh, empty anonymous player, as signing in and out do: nothing played signed out then
 * reaches an account's players.
 */
export function freshAnonymousPlayerCookie(now: Date): string {
  return playerCookie(newUlid(now.getTime()));
}

/** The player ID in a cookie, if it holds a well-formed one. */
export function readPlayerId(request: Request, cookieName: string): string | undefined {
  const value = readCookie(request, cookieName);
  return value !== undefined && isUlid(value) ? value : undefined;
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("Cookie") ?? "";
  for (const pair of header.split(";")) {
    const [key, ...value] = pair.trim().split("=");
    if (key === name) return safelyDecode(value.join("="));
  }
  return undefined;
}

function safelyDecode(value: string): string | undefined {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}
