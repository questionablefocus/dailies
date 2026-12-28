/**
 * Gets the local D1 database ready for end-to-end tests: migrations, the seeded daily puzzles, and a Wordsmith
 * puzzle old enough to be locked in the archive.
 *
 *   node --import ./generator/node/resolve-extensionless-imports.ts e2e/prepare-database.ts
 */
import { execFileSync } from "node:child_process";

import { centralPuzzle } from "../games/anagram/test-puzzles";
import { puzzleNumber } from "../server/puzzles/puzzle-number";
import { archivePuzzleDate } from "./archive-puzzle";

function run(command: string, args: string[]) {
  execFileSync(command, args, { stdio: "inherit" });
}

/** Ignored once the seed has published a real puzzle on that date, which is locked just the same. */
function publishArchivePuzzle() {
  const date = archivePuzzleDate();
  const values = [
    `e2e-archive-${date}`,
    "anagram",
    date,
    puzzleNumber("anagram", date),
    JSON.stringify(centralPuzzle),
    "e2e",
    new Date().toISOString(),
  ].map((value) => (typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`));
  const sql = `INSERT OR IGNORE INTO puzzles (id, game, puzzle_date, number, definition, generator_version, created_at) VALUES (${values.join(", ")});`;
  run("pnpm", ["exec", "wrangler", "d1", "execute", "DB", "--local", "--config", "wrangler.jsonc", "--command", sql]);
}

run("pnpm", ["db:migrate:local"]);
run("pnpm", ["db:seed:local"]);
publishArchivePuzzle();
