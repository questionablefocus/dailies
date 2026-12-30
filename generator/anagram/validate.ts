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
 * haven't been used before, and that it is exactly the pool's puzzle for those letters, with either no goal words (as
 * puzzles published before `anagram@3` were) or the ones `chooseGoalWords` picks. No problems means it can be
 * published.
 */
export async function validateAnagramPuzzleFromPool(
  definition: unknown,
  { pool, usedLetterSets }: AnagramPoolValidationContext,
): Promise<string[]> {
  if (!hasAnagramPuzzleShape(definition)) {
    return ["definition must have letters, words and pangrams (string arrays), a maxScore and optional goalWords"];
  }
  const letterSet = definition.letters.join("");
  const letterProblems = findLetterProblems(definition.letters);
  if (usedLetterSets.has(letterSet)) letterProblems.push(`letters "${letterSet}" have been used before`);
  if (letterProblems.length > 0) return letterProblems;
  const poolPuzzle = await pool.puzzleFor(letterSet);
  if (!poolPuzzle) return [`letters "${letterSet}" aren't in the puzzle pool`];
  if (!isSamePuzzle(definition, poolPuzzle)) return [`must be the pool's puzzle for "${letterSet}"`];
  const { goalWords } = definition;
  if (goalWords === undefined || isSameList(goalWords, chooseGoalWords(poolPuzzle))) return [];
  return [`goal words must be ${chooseGoalWords(poolPuzzle).join(", ")}`];
}

function isSamePuzzle(puzzle: AnagramPuzzle, other: AnagramPuzzle): boolean {
  return (
    isSameList(puzzle.words, other.words) &&
    isSameList(puzzle.pangrams, other.pangrams) &&
    puzzle.maxScore === other.maxScore
  );
}

function isSameList(list: readonly string[], other: readonly string[]): boolean {
  return list.length === other.length && list.every((item, index) => other[index] === item);
}

function findLetterProblems(letters: string[]): string[] {
  const problems: string[] = [];
  if (letters.length !== LETTER_COUNT) problems.push(`must have ${LETTER_COUNT} letters`);
  if (!letters.every((letter) => /^[a-z]$/.test(letter))) {
    problems.push("letters must be single lowercase letters a–z");
  }
  if (new Set(letters).size !== letters.length) problems.push("letters must be distinct");
  else if (!isSortedAndUnique(letters)) problems.push("letters must be sorted alphabetically");
  return problems;
}

function hasAnagramPuzzleShape(definition: unknown): definition is AnagramPuzzle {
  const candidate = definition as Partial<Record<keyof AnagramPuzzle, unknown>> | null;
  return (
    isStringArray(candidate?.letters) &&
    isStringArray(candidate?.words) &&
    isStringArray(candidate?.pangrams) &&
    typeof candidate?.maxScore === "number" &&
    (candidate.goalWords === undefined || isStringArray(candidate.goalWords))
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
