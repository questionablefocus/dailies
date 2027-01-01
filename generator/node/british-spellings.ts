import { readFileSync } from "node:fs";

import type { SpellingPair } from "../anagram/pool";

export type { SpellingPair };

export interface BritishSpellings {
  /** Every pair of a preferred British ("-ise") and American spelling from VarCon, one per pair on a line. */
  pairs: readonly SpellingPair[];
  /** Every spelling VarCon marks as British in some sense, preferred or a common variant ("meter", the device). */
  usedInBritain: ReadonlySet<string>;
}

const WORD = /^[a-z]+$/;

/**
 * Reads VarCon's `varcon.txt`, where each line lists one word's spellings with their tags, such as
 * "A Cv DV: color / B C D: colour". "A" is the preferred American spelling and "B" the preferred British "-ise"
 * spelling; a "v" after a letter marks a variant, and text after "|" or "#" is a note. Only plain lowercase words are
 * kept (no possessives).
 */
export function readBritishSpellings(varconFile: string): BritishSpellings {
  const pairs: SpellingPair[] = [];
  const usedInBritain = new Set<string>();
  for (const rawLine of readFileSync(varconFile, "latin1").split(/\r?\n/)) {
    const line = rawLine.split("#")[0]!.split("|")[0]!.trim();
    if (line === "") continue;
    const spellings = line.split(" / ").map((part) => {
      const [tags = "", word = ""] = part.split(": ");
      return { tags: tags.split(" "), word: word.trim() };
    });
    const withTag = (tag: string) =>
      spellings.filter((spelling) => spelling.tags.includes(tag)).map(({ word }) => word);
    for (const word of [...withTag("B"), ...withTag("B."), ...withTag("Bv")]) usedInBritain.add(word);
    for (const british of withTag("B")) {
      for (const american of withTag("A")) {
        if (british !== american && WORD.test(british) && WORD.test(american)) pairs.push({ british, american });
      }
    }
  }
  return { pairs, usedInBritain };
}
