import { describe, expect, it } from "vitest";

import type { WordGuessPuzzle } from "./puzzle";
import { shareText } from "./share";

const puzzle: WordGuessPuzzle = { answer: "crane" };

describe("Guesswork share text", () => {
  it("shows the puzzle number, guesses taken and a square per letter for a win", () => {
    expect(shareText(12, puzzle, { guesses: ["slate", "trace", "crane"] })).toBe(
      ["Guesswork #12 3/6", "", "⬛⬛🟦⬛🟦", "⬛🟦🟦🟧🟦", "🟦🟦🟦🟦🟦"].join("\n"),
    );
  });

  it("shows X for a loss", () => {
    const sixWrongGuesses = ["trace", "trace", "trace", "trace", "trace", "trace"];

    expect(shareText(3, puzzle, { guesses: sixWrongGuesses })?.split("\n")[0]).toBe("Guesswork #3 X/6");
  });

  it("has nothing to share while the game is in progress", () => {
    expect(shareText(12, puzzle, { guesses: ["slate"] })).toBeUndefined();
  });
});
