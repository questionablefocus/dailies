import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

import { createPlays, type PlayChange, type WriteOnPlayChange } from "../server/plays/plays";
import { guessworkPlays, sudokuPlays } from "./fixture-plays";
import { daysFromToday, publishFixturePuzzle, solvingSudokuMovesOn } from "./support";

// The port's contract, through Plays with a port of the test's own. Once PR 10's standings are tested through HTTP
// (on_the_day turning on with the same outcome, a retry raising nothing), the first test here can go.

const PLAYER = "player-on-two-devices";

/** Plays whose port records what it hears and writes what `statements` gives. */
function playsWithAPort(statements: WriteOnPlayChange = () => []) {
  const heard: PlayChange[] = [];
  const plays = createPlays(env.DB, {
    writeOnPlayChange: (change) => {
      heard.push(change);
      return statements(change);
    },
  });
  return { plays, heard };
}

describe("Plays' port for other contexts' writes", () => {
  it("hears every save about to write a play, with its outcome and on_the_day before and after", async () => {
    const yesterday = daysFromToday(-1);
    const [guesswork, sudoku] = await Promise.all([
      publishFixturePuzzle("word-guess", yesterday),
      publishFixturePuzzle("sudoku", yesterday),
    ]);
    const { plays, heard } = playsWithAPort();
    const save = (puzzle: typeof guesswork, snapshot: unknown, localDate: string) =>
      plays.saveProgress({ playerId: PLAYER, puzzle, snapshot, localDate });
    const solvedInOne = guessworkPlays.solvedInOne(yesterday);

    await save(guesswork, solvedInOne, daysFromToday(0));
    await save(guesswork, solvedInOne, yesterday);
    await save(guesswork, solvedInOne, yesterday);
    await save(sudoku, sudokuPlays.oneMove(yesterday), yesterday);
    await save(sudoku, { moves: solvingSudokuMovesOn(yesterday).slice(0, 2) }, yesterday);

    const solved = { outcome: { solved: true, guesses: 1 } };
    const unsolved = { outcome: { solved: false }, onTheDay: false };
    expect(heard).toMatchObject([
      {
        playerId: PLAYER,
        puzzleId: guesswork.id,
        puzzleDate: yesterday,
        before: undefined,
        after: { ...solved, onTheDay: false },
      },
      { before: { ...solved, onTheDay: false }, after: { ...solved, onTheDay: true } },
      { puzzleId: sudoku.id, before: undefined, after: unsolved },
      { puzzleId: sudoku.id, before: unsolved, after: unsolved },
    ]);
    expect(heard).toHaveLength(4);
  });
});

/** A statement in the chain that writes `step`, only if the statement before it changed a row. */
const chainedStep = (step: number) =>
  env.DB.prepare("INSERT INTO chain_steps (step) SELECT ? WHERE changes() > 0").bind(step);

async function stepsWritten(): Promise<number[]> {
  const { results } = await env.DB.prepare("SELECT step FROM chain_steps ORDER BY rowid").all<{ step: number }>();
  return results.map((row) => row.step);
}

/** A first save, then a save that another save beats to the play (its version moved just before it writes). */
async function aSaveThatLosesTheRace(statements: WriteOnPlayChange) {
  const today = daysFromToday(0);
  const puzzle = await publishFixturePuzzle("word-guess", today);
  const { plays } = playsWithAPort(statements);
  const save = (snapshot: unknown, ensurePlayerStored?: () => Promise<void>) =>
    plays.saveProgress({ playerId: PLAYER, puzzle, snapshot, localDate: today }, { ensurePlayerStored });
  const first = await save(guessworkPlays.oneGuess(today));
  const lost = save(guessworkPlays.threeGuesses(today), async () => {
    await env.DB.prepare("UPDATE plays SET version = version + 1 WHERE player_id = ?").bind(PLAYER).run();
  });
  return { first, lost };
}

describe("the statements a save writes after its play", () => {
  beforeEach(async () => {
    await env.DB.exec("CREATE TABLE IF NOT EXISTS chain_steps (step INTEGER NOT NULL)");
  });

  it("land in order after a save that writes its play, and none after a save that loses a race", async () => {
    const { first, lost } = await aSaveThatLosesTheRace(() => [chainedStep(1), chainedStep(2)]);

    expect(first.saved).toBe(true);
    expect(await lost).toEqual({ saved: false, reason: "conflict" });
    expect(await stepsWritten()).toEqual([1, 2]);
  });

  it("are refused when one runs without the play write, so a broken chain can't go unnoticed", async () => {
    const unchained = env.DB.prepare("INSERT INTO chain_steps (step) VALUES (3)");
    const { first, lost } = await aSaveThatLosesTheRace(() => [chainedStep(1), unchained]);

    expect(first.saved).toBe(true);
    await expect(lost).rejects.toThrow("A statement after a play write ran without it");
  });
});
