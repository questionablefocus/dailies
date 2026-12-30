import { createHash } from "node:crypto";

import { expect, it } from "vitest";

import { goalWordsOf } from "../../games/anagram/goal-words";
import { readAnagramPool } from "../anagram/pool";
import { diskDataFiles } from "./load-word-lists";

/**
 * SHA-256 of every pool puzzle's goal words, one line per puzzle ("letters: goal words"), in pool order. Goal words are
 * worked out, not stored, so they must never change once a puzzle is published: this fails if `goalWordsOf` chooses
 * differently for any pool puzzle. (Rebuilding the pool also changes it; then check the explicit golden lines in
 * `games/anagram/goal-words.golden.ts` still pass before updating it.)
 */
const POOL_GOAL_WORDS_SHA256 = "69494bb33b6fe1f76f19f2686fed7d38ff95d5ba986b2c098514f6892e754aa3";

it("chooses the same goal words for every pool puzzle as when goal words shipped", async () => {
  const pool = await readAnagramPool(diskDataFiles);
  const lines = await Promise.all(
    pool.letterSets.map(async (letterSet) => {
      const puzzle = await pool.puzzleFor(letterSet);
      if (puzzle === undefined) throw new Error(`No pool puzzle for ${letterSet}`);
      return `${letterSet}: ${goalWordsOf(puzzle).join(" ")}`;
    }),
  );

  expect(lines).toHaveLength(1919);
  expect(createHash("sha256").update(lines.join("\n")).digest("hex")).toBe(POOL_GOAL_WORDS_SHA256);
});
