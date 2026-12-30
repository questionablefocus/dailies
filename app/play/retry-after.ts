/** How long a 429 asked the client to wait, from its `Retry-After` (in seconds), or undefined if it didn't say. */
export function retryAfterMs(headers: Headers): number | undefined {
  const seconds = Number(headers.get("Retry-After"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}
