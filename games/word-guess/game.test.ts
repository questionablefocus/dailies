import { describe, expect, it } from "vitest";

import {
  startProgress,
  type WordGuessProgress,
  isFinished,
  parseOutcome,
  extendsProgress,
  outcomeOf,
  gameStatus,
  submitGuess,
  replayProgress,
} from "./game";
import type { WordGuessPuzzle } from "./puzzle";

const puzzle: WordGuessPuzzle = { answer: "crane" };
const validGuesses = new Set(["crane", "trace", "slate", "audio", "pious", "nymph", "ghost"]);
const isValidGuess = (word: string) => validGuesses.has(word);

function playGuesses(guesses: string[]): WordGuessProgress {
  return guesses.reduce((progress, guess) => {
    const result = submitGuess(puzzle, progress, guess, isValidGuess);
    if (!result.accepted) throw new Error(`"${guess}" was rejected: ${result.reason}`);
    return result.progress;
  }, startProgress());
}

const sixWrongGuesses = ["trace", "slate", "audio", "pious", "nymph", "ghost"];

describe("Guesswork play", () => {
  it("starts in progress with no guesses", () => {
    expect(gameStatus(puzzle, startProgress())).toBe("in_progress");
    expect(outcomeOf(puzzle, startProgress())).toEqual({ solved: false, guesses: 0 });
    expect(isFinished(outcomeOf(puzzle, startProgress()))).toBe(false);
  });

  it("records an accepted guess", () => {
    const progress = playGuesses(["trace"]);

    expect(progress).toEqual({ guesses: ["trace"] });
    expect(gameStatus(puzzle, progress)).toBe("in_progress");
  });

  it("ignores surrounding spaces and capital letters in a guess", () => {
    expect(playGuesses(["  TrAcE "])).toEqual({ guesses: ["trace"] });
  });

  it("is won by guessing the answer", () => {
    const progress = playGuesses(["trace", "crane"]);

    expect(gameStatus(puzzle, progress)).toBe("won");
    expect(outcomeOf(puzzle, progress)).toEqual({ solved: true, guesses: 2 });
    expect(isFinished(outcomeOf(puzzle, progress))).toBe(true);
  });

  it("is won by guessing the answer on the last guess", () => {
    const progress = playGuesses([...sixWrongGuesses.slice(0, 5), "crane"]);

    expect(gameStatus(puzzle, progress)).toBe("won");
    expect(outcomeOf(puzzle, progress)).toEqual({ solved: true, guesses: 6 });
  });

  it("is lost after six wrong guesses, and still counts toward the streak", () => {
    const progress = playGuesses(sixWrongGuesses);

    expect(gameStatus(puzzle, progress)).toBe("lost");
    expect(outcomeOf(puzzle, progress)).toEqual({ solved: false, guesses: 6 });
    expect(isFinished(outcomeOf(puzzle, progress))).toBe(true);
  });
});

describe("Guesswork guess rejections", () => {
  it("rejects a guess that is not five letters", () => {
    expect(submitGuess(puzzle, startProgress(), "cran", isValidGuess)).toEqual({
      accepted: false,
      reason: "wrong_length",
    });
    expect(submitGuess(puzzle, startProgress(), "cranes", isValidGuess)).toEqual({
      accepted: false,
      reason: "wrong_length",
    });
  });

  it("rejects a five-letter guess that is not in the word list", () => {
    expect(submitGuess(puzzle, startProgress(), "xqzvw", isValidGuess)).toEqual({
      accepted: false,
      reason: "not_a_word",
    });
  });

  it("rejects any guess once the game is won", () => {
    const won = playGuesses(["crane"]);

    expect(submitGuess(puzzle, won, "trace", isValidGuess)).toEqual({ accepted: false, reason: "game_over" });
  });

  it("rejects any guess once the game is lost", () => {
    const lost = playGuesses(sixWrongGuesses);

    expect(submitGuess(puzzle, lost, "crane", isValidGuess)).toEqual({ accepted: false, reason: "game_over" });
  });
});

describe("Guesswork saved progress validation", () => {
  it("accepts progress made by playing by the rules", () => {
    const snapshot = { guesses: ["trace", "crane"] };

    expect(replayProgress(puzzle, snapshot, isValidGuess)).toEqual({ valid: true, progress: snapshot });
  });

  it("accepts a game that has not started", () => {
    expect(replayProgress(puzzle, { guesses: [] }, isValidGuess)).toEqual({ valid: true, progress: startProgress() });
  });

  it("returns the progress with normalised guesses", () => {
    expect(replayProgress(puzzle, { guesses: ["TRACE"] }, isValidGuess)).toEqual({
      valid: true,
      progress: { guesses: ["trace"] },
    });
  });

  it("rejects progress that is not a list of guesses", () => {
    for (const snapshot of [null, "crane", {}, { guesses: "crane" }, { guesses: ["crane", 7] }]) {
      expect(replayProgress(puzzle, snapshot, isValidGuess)).toEqual({ valid: false, reason: "malformed" });
    }
  });

  it("rejects a guess that is not in the word list", () => {
    expect(replayProgress(puzzle, { guesses: ["trace", "xqzvw"] }, isValidGuess)).toEqual({
      valid: false,
      reason: "not_a_word",
      guessIndex: 1,
    });
  });

  it("rejects a guess of the wrong length", () => {
    expect(replayProgress(puzzle, { guesses: ["cranes"] }, isValidGuess)).toEqual({
      valid: false,
      reason: "wrong_length",
      guessIndex: 0,
    });
  });

  it("rejects guesses made after the answer was found", () => {
    expect(replayProgress(puzzle, { guesses: ["crane", "trace"] }, isValidGuess)).toEqual({
      valid: false,
      reason: "game_over",
      guessIndex: 1,
    });
  });

  it("rejects more than six guesses", () => {
    expect(replayProgress(puzzle, { guesses: [...sixWrongGuesses, "crane"] }, isValidGuess)).toEqual({
      valid: false,
      reason: "game_over",
      guessIndex: 6,
    });
  });
});

const guessed = (...guesses: string[]) => ({ guesses });

describe("Progress that moves forward in Guesswork", () => {
  it.each([
    ["adds guesses after the saved ones", guessed("slate"), guessed("slate", "crane"), true],
    ["is the same as the saved progress", guessed("slate"), guessed("slate"), true],
    ["starts from nothing saved", guessed(), guessed("slate"), true],
    ["drops a saved guess", guessed("slate", "pious"), guessed("slate"), false],
    ["changes a saved guess", guessed("slate"), guessed("pious"), false],
  ])("extends the saved progress when it %s", (_, saved, next, expected) => {
    expect(extendsProgress(saved, next)).toBe(expected);
  });
});

describe("reading a stored Guesswork outcome", () => {
  it("reads a solved or unsolved play of up to six guesses", () => {
    expect(parseOutcome({ solved: true, guesses: 4 })).toEqual({ solved: true, guesses: 4 });
    expect(parseOutcome({ solved: false, guesses: 0 })).toEqual({ solved: false, guesses: 0 });
  });

  it.each([
    ["more guesses than a game allows", { solved: false, guesses: 7 }],
    ["a negative guess count", { solved: false, guesses: -1 }],
    ["a fractional guess count", { solved: true, guesses: 2.5 }],
    ["no solved flag", { guesses: 2 }],
    ["a solve with no guesses", { solved: true, guesses: 0 }],
  ])("refuses %s", (_, stored) => {
    expect(parseOutcome(stored)).toBeUndefined();
  });
});
