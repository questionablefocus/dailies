/**
 * When the browser sends a player's progress: each save is a request and a D1 write on the Workers Free plan, so
 * moves wait until the player stops, but never longer than the longest wait while moves keep coming.
 */
export const QUIET_BEFORE_SENDING_MS = 5_000;
export const LONGEST_WAIT_BEFORE_SENDING_MS = 30_000;
