import { chooseGoalWords } from "../../games/anagram/goal-words";
import { LETTER_COUNT, type AnagramPuzzle } from "../../games/anagram/puzzle";
import { isSortedAndUnique } from "../sorted";
import type { AnagramPool } from "./pool";

export interface AnagramPoolValidationContext {
  pool: AnagramPool;
  usedLetterSets: ReadonlySet<string>;
}

/**
 * Lists everything wrong with a Wordsmith puzzle definition for publishing: its shape, its letters, that they
 * haven't been used before, and that it is exactly the pool's puzzle for those letters, bonus words included, with
 * the goal words `chooseGoalWords` picks. No problems means it can be published. (Only new puzzles are validated:
 * puzzles published before `anagram@4`, without bonus words, are read by `parsePuzzle` and never validated again.)
 */
export async function validateAnagramPuzzleFromPool(
  definition: unknown,
  { pool, usedLetterSets }: AnagramPoolValidationContext,
): Promise<string[]> {
  if (!hasAnagramPuzzleShape(definition)) {
    return ["definition must have letters, words, pangrams, bonusWords and goalWords (string arrays) and a maxScore"];
  }
  const letterSet = definition.letters.join("");
  const letterProblems = findLetterProblems(definition.letters);
  if (usedLetterSets.has(letterSet)) letterProblems.push(`letters "${letterSet}" have been used before`);
  if (letterProblems.length > 0) return letterProblems;
  const poolPuzzle = await pool.puzzleFor(letterSet);
  if (!poolPuzzle) return [`letters "${letterSet}" aren't in the puzzle pool`];
  if (!isSamePuzzle(definition, poolPuzzle)) return [`must be the pool's puzzle for "${letterSet}"`];
  const goalWords = chooseGoalWords(poolPuzzle, pool.neverGoalWords, pool.britishSpellings);
  return isSameList(definition.goalWords, goalWords) ? [] : [`goal words must be ${goalWords.join(", ")}`];
}

function isSamePuzzle(puzzle: AnagramPuzzle, other: AnagramPuzzle): boolean {
  return (
    puzzle.maxScore === other.maxScore &&
    isSameList(puzzle.words, other.words) &&
    isSameList(puzzle.pangrams, other.pangrams) &&
    isSameList(puzzle.bonusWords, other.bonusWords)
  );
}

function isSameList(list: readonly string[], other: readonly string[]): boolean {
  return list.length === other.length && list.every((item, index) => other[index] === item);
}

function findLetterProblems(letters: readonly string[]): string[] {
  const problems: string[] = [];
  if (letters.length !== LETTER_COUNT) problems.push(`must have ${LETTER_COUNT} letters`);
  if (!letters.every((letter) => letter.length === 1 && letter >= "a" && letter <= "z")) {
    problems.push("letters must be single lowercase letters a–z");
  }
  if (!isSortedAndUnique(letters)) {
    problems.push(
      new Set(letters).size !== letters.length ? "letters must be distinct" : "letters must be sorted alphabetically",
    );
  }
  return problems;
}

function hasAnagramPuzzleShape(definition: unknown): definition is Required<AnagramPuzzle> {
  const candidate = definition as Partial<Record<keyof AnagramPuzzle, unknown>> | null;
  return (
    isStringArray(candidate?.letters) &&
    isStringArray(candidate?.words) &&
    isStringArray(candidate?.pangrams) &&
    typeof candidate?.maxScore === "number" &&
    isStringArray(candidate?.bonusWords) &&
    isStringArray(candidate?.goalWords)
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
