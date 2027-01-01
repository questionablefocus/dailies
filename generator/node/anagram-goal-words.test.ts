import { createHash } from "node:crypto";

import { expect, it } from "vitest";

import { derivedGoalWordsOf } from "../../games/anagram/derived-goal-words";
import { readAnagramPool } from "../anagram/pool";
import { diskDataFiles } from "./disk-data-files";

/**
 * SHA-256 of every pool puzzle's goal words as the frozen first rule works them out (`derived-goal-words.ts`), one line
 * per puzzle ("letters: goal words"), in pool order.
 *
 * Puzzles published before `anagram@3` don't store their goal words, so these must never change: this fails if the
 * rule chooses differently for any pool puzzle. Puzzles published since store the words `chooseGoalWords` picked, so a
 * new rule goes there and changes only puzzles not yet published.
 *
 * Rebuilding the pool also changes the digest; then check the explicit golden lines in
 * `games/anagram/goal-words.golden.ts` still pass before updating it.
 */
const POOL_GOAL_WORDS_SHA256 = "84fa2f46787648d25eec37e2354ea1f096c7b6ff975ad320ec892a820a5c7a96";

it("works out the same goal words for every pool puzzle as when goal words shipped", async () => {
  const pool = await readAnagramPool(diskDataFiles);
  const lines = await Promise.all(
    pool.letterSets.map(async (letterSet) => {
      const puzzle = await pool.puzzleFor(letterSet);
      if (puzzle === undefined) throw new Error(`No pool puzzle for ${letterSet}`);
      return `${letterSet}: ${derivedGoalWordsOf(puzzle).join(" ")}`;
    }),
  );

  expect(lines).toHaveLength(1883);
  expect(createHash("sha256").update(lines.join("\n")).digest("hex")).toBe(POOL_GOAL_WORDS_SHA256);
});
