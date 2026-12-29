import { describe, expect, it } from "vitest";

import { createFeedbackCounter } from "./feedback-count";

describe("Counting the feedback a game shows", () => {
  it("gives every message its own number, so a repeated message is announced again even after a clear", () => {
    const counter = createFeedbackCounter();

    const first = counter.next();
    // A clear in between doesn't reset the count: it never touches the counter.
    const repeated = counter.next();

    expect(repeated).not.toBe(first);
    expect(repeated).toBeGreaterThan(first);
  });
});
