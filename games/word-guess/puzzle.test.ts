import { describe, expect, it } from "vitest";

import { parsePuzzle } from "./puzzle";

describe("parsing a Guesswork puzzle definition", () => {
  it("accepts a five-letter lowercase answer", () => {
    expect(parsePuzzle({ answer: "crane" })).toEqual({ answer: "crane" });
  });

  it.each([null, "crane", {}, { answer: "cranes" }, { answer: "CRANE" }, { answer: 12345 }])(
    "rejects %j",
    (definition) => {
      expect(parsePuzzle(definition)).toBeUndefined();
    },
  );
});
