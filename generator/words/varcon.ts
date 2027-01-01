import type { SpellingPair } from "./spelling-pairs";

/** What VarCon says about British and American spellings. */
export interface Varcon {
  /**
   * Each preferred American spelling with a different preferred British ("-ise") spelling of the same word, once, even
   * where Britain uses the American one too ("among" and "amongst"), so a puzzle never takes both as goal words.
   */
  pairs: readonly SpellingPair[];
  /**
   * Every spelling British English uses in some sense: tagged British ("B" or "Z"), preferred, equal or a variant, in
   * a sense VarCon doesn't mark "(-)" (rarely used or archaic, such as "gray" for the unit of radiation).
   */
  usedInBritain: ReadonlySet<string>;
  /** Every spelling tagged American that British English never uses in any sense ("color", "math", "plow"). */
  americanOnly: ReadonlySet<string>;
}

const WORD = /^[a-z]+$/;

/**
 * Reads VarCon's `varcon.txt`. Each line lists one word's spellings with their tags, such as
 * "A Cv DV: color / B C D: colour". A tag is a spelling category ("A" American, "B" British "-ise", "Z" British
 * "-ize", "C" Canadian, "D" Australian, "_" other) and an optional variant indicator ("." equal, where dictionaries
 * disagree; "v" variant; "V" seldom used; "-" possible; "x" improper). Text after "|" (a sense, such as "| bank") or
 * "#" (a comment) is a note; a note starting "(-)" marks a rarely used or archaic sense. A line with no "Z" tag lets
 * "B" stand for it. Only plain lowercase words are kept (no possessives or capitals).
 */
export function parseVarcon(text: string): Varcon {
  const pairs = new Map<string, SpellingPair>();
  const usedInBritain = new Set<string>();
  const taggedAmerican = new Set<string>();
  for (const rawLine of text.split(/\r?\n/)) {
    const [line = "", note = ""] = rawLine
      .split("#")[0]!
      .split("|")
      .map((part) => part.trim());
    if (line === "") continue;
    const rareSense = note.startsWith("(-)");
    const spellings = line.split(" / ").flatMap((part) => {
      const [tags = "", word = ""] = part.split(": ");
      return WORD.test(word.trim()) ? [{ tags: tags.split(" "), word: word.trim() }] : [];
    });
    const withTag = (...tags: string[]) =>
      spellings.filter((spelling) => spelling.tags.some((tag) => tags.includes(tag))).map(({ word }) => word);
    if (!rareSense) for (const word of withTag("B", "B.", "Bv", "Z", "Z.", "Zv")) usedInBritain.add(word);
    for (const word of withTag("A", "A.", "Av", "AV", "A-", "Ax")) taggedAmerican.add(word);
    for (const british of withTag("B")) {
      for (const american of withTag("A")) {
        if (british !== american) pairs.set(`${american} ${british}`, { american, british });
      }
    }
  }
  return {
    pairs: [...pairs.values()],
    usedInBritain,
    americanOnly: new Set([...taggedAmerican].filter((word) => !usedInBritain.has(word))),
  };
}
