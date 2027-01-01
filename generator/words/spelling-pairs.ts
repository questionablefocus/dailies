/** An American spelling of a word and its British spelling, such as "color" and "colour". */
export interface SpellingPair {
  american: string;
  british: string;
}

/** The pairs as a file, "american british" a line. */
export function formatSpellingPairs(pairs: readonly SpellingPair[]): string {
  return pairs.map(({ american, british }) => `${american} ${british}\n`).join("");
}

/** The pairs in a file of "american british" lines, skipping blank lines and "#" comments. */
export function parseSpellingPairs(text: string): SpellingPair[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => {
      const [american = "", british = ""] = line.split(" ");
      return { american, british };
    });
}
