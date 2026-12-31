import { describe, expect, it } from "vitest";

import { parsePuzzle, repeatKeyOf } from "./puzzle";

describe("parsing a Guesswork puzzle definition", () => {
  it("accepts a five-letter lowercase answer", () => {
    expect(parsePuzzle({ answer: "crane" })).toEqual({ answer: "crane" });
  });

  it("uses the answer as the repeat key", () => {
    expect(repeatKeyOf({ answer: "crane" })).toBe("crane");
  });

  it.each([null, [], "crane", {}, { answer: "cranes" }, { answer: "CRANE" }, { answer: 12345 }])(
    "rejects %j",
    (definition) => {
      expect(parsePuzzle(definition)).toBeUndefined();
    },
  );
});
