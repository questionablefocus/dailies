import { describe, expect, it } from "vitest";

import type { WordGuessPuzzle } from "./puzzle";
import { shareText } from "./share";

const puzzle: WordGuessPuzzle = { answer: "crane" };

const puzzleUrl = "https://dailies.questionablefocus.com/word-guess/2026-12-30";

describe("Guesswork share text", () => {
  it("shows the puzzle number, guesses taken, a square per letter for a win and the link to the puzzle", () => {
    expect(shareText(12, puzzle, { guesses: ["slate", "trace", "crane"] }, puzzleUrl)).toBe(
      ["Guesswork #12 3/6", "", "⬛⬛🟩⬛🟩", "⬛🟩🟩🟨🟩", "🟩🟩🟩🟩🟩", puzzleUrl].join("\n"),
    );
  });

  it("shows X for a loss", () => {
    const sixWrongGuesses = ["trace", "trace", "trace", "trace", "trace", "trace"];

    expect(shareText(3, puzzle, { guesses: sixWrongGuesses }, puzzleUrl)?.split("\n")[0]).toBe("Guesswork #3 X/6");
  });

  it("has nothing to share while the game is in progress", () => {
    expect(shareText(12, puzzle, { guesses: ["slate"] }, puzzleUrl)).toBeUndefined();
  });
});
