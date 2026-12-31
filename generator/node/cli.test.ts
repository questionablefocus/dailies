import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { games } from "../../games/catalog";
import type { ScheduledPuzzle } from "../puzzles";

const repoRoot = join(import.meta.dirname, "..", "..");
let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "dailies-cli-test-"));
});

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function runCli(args: string[], env: Record<string, string> = {}) {
  return spawnSync(
    process.execPath,
    ["--import", "./generator/node/resolve-extensionless-imports.ts", "generator/node/cli.ts", ...args],
    {
      cwd: repoRoot,
      encoding: "utf8",
      env: { ...process.env, PUZZLE_SEED_SECRET: "cli-test-secret", ...env },
    },
  );
}

describe("puzzle generator CLI", () => {
  it("generates a schedule and validates it round-trip, including --earlier", () => {
    const generated = runCli(["generate", "--game", "sudoku", "--from", "2027-01-01", "--days", "2"]);
    expect(generated.status).toBe(0);

    const scheduleFile = join(tempDir, "schedule.json");
    writeFileSync(scheduleFile, generated.stdout);
    const parsed = JSON.parse(generated.stdout) as ScheduledPuzzle[];
    expect(parsed).toHaveLength(2);

    const validated = runCli(["validate", scheduleFile]);
    expect(validated.status).toBe(0);
    expect(validated.stderr).toContain("2 puzzles are valid");

    // Passing the first 2 days as --earlier when generating day 3 matches generating days 1..3 together.
    const threeDays = runCli(["generate", "--game", "sudoku", "--from", "2027-01-01", "--days", "3"]);
    expect(threeDays.status).toBe(0);
    const dayThreeWithEarlier = runCli([
      "generate",
      "--game",
      "sudoku",
      "--from",
      "2027-01-03",
      "--days",
      "1",
      "--earlier",
      scheduleFile,
    ]);
    expect(dayThreeWithEarlier.status).toBe(0);
    expect(JSON.parse(dayThreeWithEarlier.stdout)).toEqual([(JSON.parse(threeDays.stdout) as ScheduledPuzzle[])[2]]);
  });

  it("prints usage listing every game dynamically and exits 2 on bad flags or unknown game", () => {
    const unknownFlag = runCli(["generate", "--bogus"]);
    expect(unknownFlag.status).toBe(2);
    for (const game of games) expect(unknownFlag.stderr).toContain(game.slug);

    const unknownGame = runCli(["generate", "--game", "chess", "--from", "2027-01-01"]);
    expect(unknownGame.status).toBe(2);
    for (const game of games) expect(unknownGame.stderr).toContain(game.slug);
  });

  it("rejects malformed JSON and non-array/non-object payloads cleanly with exit 2", () => {
    const badJson = join(tempDir, "bad.json");
    writeFileSync(badJson, "{ not valid json");
    expect(runCli(["validate", badJson]).status).toBe(2);

    const notArray = join(tempDir, "object.json");
    writeFileSync(notArray, JSON.stringify({ game: "word-guess" }));
    const notArrayResult = runCli(["validate", notArray]);
    expect(notArrayResult.status).toBe(2);
    expect(notArrayResult.stderr).toContain("JSON array");

    const badElement = join(tempDir, "null-item.json");
    writeFileSync(badElement, JSON.stringify([null]));
    const badElementResult = runCli(["validate", badElement]);
    expect(badElementResult.status).toBe(2);
    expect(badElementResult.stderr).toContain("JSON array");
  });
});
