/**
 * Counts the messages a game has shown, so each one gets its own number: a message shown again, even straight after the
 * last one was cleared, is a new one that screen readers announce again.
 */
export function createFeedbackCounter() {
  let shown = 0;
  return {
    /** The next message's number. */
    next(): number {
      shown += 1;
      return shown;
    },
  };
}
