import { describe, expect, it } from "vitest";

import { evaluateGuess, keyboardState } from "./evaluation";

describe("Guesswork guess evaluation", () => {
  it("marks every letter correct when the guess is the answer", () => {
    expect(evaluateGuess("crane", "crane")).toEqual(["correct", "correct", "correct", "correct", "correct"]);
  });

  it("marks letters in the right place, elsewhere in the word, or not in the word", () => {
    expect(evaluateGuess("crane", "trace")).toEqual(["absent", "correct", "correct", "present", "correct"]);
  });

  it("marks a repeated guess letter present only as often as it is unmatched in the answer", () => {
    expect(evaluateGuess("abbey", "babes")).toEqual(["present", "present", "correct", "correct", "absent"]);
  });

  it("marks extra copies of a letter absent once the answer's copies are matched", () => {
    expect(evaluateGuess("crane", "eerie")).toEqual(["absent", "absent", "present", "absent", "correct"]);
  });

  it("gives a correct match priority over an earlier present copy of the same letter", () => {
    expect(evaluateGuess("lapse", "sassy")).toEqual(["absent", "correct", "absent", "correct", "absent"]);
  });

  it("marks every copy present when the answer has enough unmatched copies", () => {
    expect(evaluateGuess("sissy", "asses")).toEqual(["absent", "present", "correct", "absent", "present"]);
  });
});

describe("Guesswork keyboard state", () => {
  it("has no state for letters that have not been guessed", () => {
    expect(keyboardState("crane", ["trace"]).has("z")).toBe(false);
  });

  it("remembers the best feedback each letter has received", () => {
    const keyboard = keyboardState("crane", ["nails", "train"]);

    expect(keyboard.get("n")).toBe("present");
    expect(keyboard.get("a")).toBe("correct");
    expect(keyboard.get("r")).toBe("correct");
    expect(keyboard.get("l")).toBe("absent");
  });

  it("does not downgrade a letter when a later guess places it badly", () => {
    const keyboard = keyboardState("crane", ["crane", "races"]);

    expect(keyboard.get("c")).toBe("correct");
  });

  it("keeps a letter correct when the same guess also has an absent copy of it", () => {
    const keyboard = keyboardState("crane", ["eerie"]);

    expect(keyboard.get("e")).toBe("correct");
  });
});
