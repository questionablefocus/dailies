export const PLAYER_COOKIE = "dailies_player";

const PLAYER_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export function playerCookie(playerId: string): string {
  return `${PLAYER_COOKIE}=${playerId}; Path=/; Max-Age=${PLAYER_COOKIE_MAX_AGE_SECONDS}; HttpOnly; Secure; SameSite=Lax`;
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
