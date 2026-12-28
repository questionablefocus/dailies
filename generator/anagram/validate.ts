import { LETTER_COUNT, MIN_WORD_LENGTH, type AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram, totalScore } from "../../games/anagram/scoring";
import type { AnagramDictionary } from "./dictionary";
import { type AnagramPool, DEFAULT_PLAYABILITY_BOUNDS, type PlayabilityBounds } from "./pool";

export interface AnagramValidationContext {
  dictionary: AnagramDictionary;
  usedLetterSets: ReadonlySet<string>;
  bounds?: PlayabilityBounds;
}

/**
 * Lists everything wrong with a Wordsmith puzzle definition, checking its words against the whole dictionary. Too
 * costly for the Worker, so it runs over every puzzle in the pool in CI; publishing checks puzzles against the pool.
 */
export function validateAnagramPuzzle(
  definition: unknown,
  { dictionary, usedLetterSets, bounds = DEFAULT_PLAYABILITY_BOUNDS }: AnagramValidationContext,
): string[] {
  if (!hasAnagramPuzzleShape(definition)) {
    return ["definition must have letters, words and pangrams (string arrays) and a maxScore"];
  }
  const letterProblems = findLetterProblems(definition.letters, usedLetterSets);
  if (letterProblems.length > 0) return letterProblems;
  return [
    ...findWordListProblems(definition, dictionary),
    ...findPangramProblems(definition),
    ...findScoreProblems(definition),
    ...findPlayabilityProblems(definition, bounds),
  ];
}

export interface AnagramPoolValidationContext {
  pool: AnagramPool;
  usedLetterSets: ReadonlySet<string>;
}

/**
 * Lists everything wrong with a Wordsmith puzzle definition for publishing: its shape, its letters, that they
 * haven't been used before, and that it is exactly the pool's puzzle for those letters. No problems means it can be
 * published.
 */
export async function validateAnagramPuzzleFromPool(
  definition: unknown,
  { pool, usedLetterSets }: AnagramPoolValidationContext,
): Promise<string[]> {
  if (!hasAnagramPuzzleShape(definition)) {
    return ["definition must have letters, words and pangrams (string arrays) and a maxScore"];
  }
  const letterProblems = findLetterProblems(definition.letters, usedLetterSets);
  if (letterProblems.length > 0) return letterProblems;
  const letterSet = definition.letters.join("");
  const poolPuzzle = await pool.puzzleFor(letterSet);
  if (!poolPuzzle) return [`letters "${letterSet}" aren't in the puzzle pool`];
  return isSamePuzzle(definition, poolPuzzle) ? [] : [`must be the pool's puzzle for "${letterSet}"`];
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

function findLetterProblems(letters: string[], usedLetterSets: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  if (letters.length !== LETTER_COUNT) problems.push(`must have ${LETTER_COUNT} letters`);
  if (!letters.every((letter) => /^[a-z]$/.test(letter))) {
    problems.push("letters must be single lowercase letters a–z");
  }
  if (new Set(letters).size !== letters.length) problems.push("letters must be distinct");
  else if (!isSortedAndUnique(letters)) problems.push("letters must be sorted alphabetically");
  if (usedLetterSets.has(letters.join(""))) {
    problems.push(`letters "${letters.join("")}" have been used before`);
  }
  return problems;
}

function findWordListProblems(puzzle: AnagramPuzzle, dictionary: AnagramDictionary): string[] {
  const listed = new Set(puzzle.words);
  const expected = dictionary.wordsMakeableFrom(puzzle.letters);
  const missing = expected.filter((word) => !listed.has(word));
  const tooShort = puzzle.words.filter((word) => word.length < MIN_WORD_LENGTH);
  const usesOtherLetters = puzzle.words.filter((word) => ![...word].every((letter) => puzzle.letters.includes(letter)));
  const notInDictionary = puzzle.words.filter((word) => !dictionary.has(word));

  return [
    ...describeWords(tooShort, `shorter than ${MIN_WORD_LENGTH} letters`),
    ...describeWords(usesOtherLetters, "using letters outside the puzzle"),
    ...describeWords(notInDictionary, "not in the dictionary"),
    ...describeWords(missing, "missing from the word list"),
    ...(isSortedAndUnique(puzzle.words) ? [] : ["words must be sorted with no duplicates"]),
  ];
}

function findPangramProblems(puzzle: AnagramPuzzle): string[] {
  const expected = puzzle.words.filter(isPangram);
  if (expected.length === 0) return ["has no pangram"];
  const matches =
    expected.length === puzzle.pangrams.length && expected.every((word, index) => puzzle.pangrams[index] === word);
  return matches ? [] : [`pangrams must be exactly ${expected.join(", ")}`];
}

function findScoreProblems(puzzle: AnagramPuzzle): string[] {
  const expected = totalScore(puzzle.words);
  return puzzle.maxScore === expected ? [] : [`maxScore must be ${expected}, got ${puzzle.maxScore}`];
}

function findPlayabilityProblems(puzzle: AnagramPuzzle, bounds: PlayabilityBounds): string[] {
  const problems: string[] = [];
  const wordCount = puzzle.words.length;
  if (wordCount < bounds.minWords || wordCount > bounds.maxWords) {
    problems.push(`has ${wordCount} words, outside ${bounds.minWords}–${bounds.maxWords}`);
  }
  if (puzzle.maxScore < bounds.minScore || puzzle.maxScore > bounds.maxScore) {
    problems.push(`max score ${puzzle.maxScore} is outside ${bounds.minScore}–${bounds.maxScore}`);
  }
  return problems;
}

function describeWords(words: string[], problem: string): string[] {
  if (words.length === 0) return [];
  const count = words.length === 1 ? "1 word" : `${words.length} words`;
  return [`${count} ${problem}: ${words.join(", ")}`];
}

function isSortedAndUnique(values: readonly string[]): boolean {
  return values.every((value, index) => index === 0 || (values[index - 1] as string) < value);
}

function hasAnagramPuzzleShape(definition: unknown): definition is AnagramPuzzle {
  const candidate = definition as Partial<Record<keyof AnagramPuzzle, unknown>> | null;
  return (
    isStringArray(candidate?.letters) &&
    isStringArray(candidate?.words) &&
    isStringArray(candidate?.pangrams) &&
    typeof candidate?.maxScore === "number"
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
