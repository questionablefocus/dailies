/**
 * A random IPv6 /64 network, written as its first four groups, such as `fd3a:91c2:7e04:5b1d`, for tests that need a
 * client address nobody else in the run uses: the server counts IPv6 clients by their /64, and its rate limiters'
 * counts are shared by the whole run. Used by the Worker tests and the end-to-end tests.
 */
export function randomClientNetwork(): string {
  const hex = crypto.randomUUID().replaceAll("-", "");
  // Character 12 is the UUID's version, the same in every one, so it's skipped.
  return `fd${hex.slice(0, 2)}:${hex.slice(2, 6)}:${hex.slice(6, 10)}:${hex.slice(13, 17)}`;
}
