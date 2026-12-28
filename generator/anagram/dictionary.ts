import { LETTER_COUNT, MIN_WORD_LENGTH } from "../../games/anagram/puzzle";

/** The Wordsmith dictionary, indexed so the words a letter set can make are quick to find. */
export interface AnagramDictionary {
  has(word: string): boolean;
  /** Every dictionary word of 4+ letters spelled only with these letters (letters reusable), sorted. */
  wordsMakeableFrom(letters: readonly string[]): string[];
  /** Every 7-letter set that spells at least one dictionary word (a pangram), as sorted letter strings. */
  pangramLetterSets: readonly string[];
}

export function createAnagramDictionary(words: readonly string[]): AnagramDictionary {
  const wordSet = new Set(words.filter((word) => word.length >= MIN_WORD_LENGTH));
  const wordsByLetterMask = groupWordsByLetterMask(wordSet);
  const pangramLetterSets = [...wordsByLetterMask.keys()]
    .filter((mask) => countLetters(mask) === LETTER_COUNT)
    .map(lettersOfMask);
  pangramLetterSets.sort();

  return {
    has: (word) => wordSet.has(word),
    wordsMakeableFrom: (letters) => {
      const makeable = subsetsOf(letterMask(letters.join(""))).flatMap((mask) => wordsByLetterMask.get(mask) ?? []);
      makeable.sort();
      return makeable;
    },
    pangramLetterSets,
  };
}

function groupWordsByLetterMask(words: Iterable<string>): Map<number, string[]> {
  const groups = new Map<number, string[]>();
  for (const word of words) {
    const mask = letterMask(word);
    if (mask === undefined) continue;
    const group = groups.get(mask) ?? [];
    group.push(word);
    groups.set(mask, group);
  }
  return groups;
}

const LETTER_A = "a".charCodeAt(0);

/** One bit per distinct letter a–z; undefined if the text has any other character. */
function letterMask(text: string): number | undefined {
  let mask = 0;
  for (let index = 0; index < text.length; index++) {
    const letterIndex = text.charCodeAt(index) - LETTER_A;
    if (letterIndex < 0 || letterIndex >= 26) return undefined;
    mask |= 1 << letterIndex;
  }
  return mask;
}

/** Every non-empty subset of the mask's bits, including the mask itself. */
function subsetsOf(mask: number | undefined): number[] {
  if (mask === undefined) return [];
  const subsets: number[] = [];
  for (let subset = mask; subset > 0; subset = (subset - 1) & mask) subsets.push(subset);
  return subsets;
}

function countLetters(mask: number): number {
  let count = 0;
  for (let remaining = mask; remaining > 0; remaining &= remaining - 1) count++;
  return count;
}

function lettersOfMask(mask: number): string {
  let letters = "";
  for (let letterIndex = 0; letterIndex < 26; letterIndex++) {
    if (mask & (1 << letterIndex)) letters += String.fromCharCode(LETTER_A + letterIndex);
  }
  return letters;
}
