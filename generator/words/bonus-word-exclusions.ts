/**
 * What keeps a word out of Wordsmith's bonus words, beyond the lists themselves and the forms of their words
 * (`word-forms.ts`): any word containing strong profanity. The bonus words come from a large dictionary that nobody
 * curated, and a published puzzle's bonus words can never be taken back.
 */

/**
 * Profanity that turns up inside longer words ("horseshit"), where no list of single words or their forms catches it.
 * No bonus word may contain one.
 */
export const BONUS_WORD_BLOCKED_STEMS = [
  "bitch",
  "cocksuck",
  "cunt",
  "fuck",
  "nigga",
  "nigger",
  "piss",
  "shit",
  "slut",
  "whore",
];

export function containsBlockedStem(word: string): boolean {
  return BONUS_WORD_BLOCKED_STEMS.some((stem) => word.includes(stem));
}
