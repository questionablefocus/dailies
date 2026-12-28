/** The word lists every generator and validator needs. */
export interface WordLists {
  wordGuessAnswers: readonly string[];
  wordGuessGuesses: readonly string[];
  anagramDictionary: readonly string[];
}

/** Parses a word list file: one lowercase word per line. */
export function parseWordList(text: string): string[] {
  return text.split("\n").filter((line) => line.length > 0);
}
