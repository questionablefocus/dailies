import { describe, expect, it } from "vitest";

import { centralPuzzle } from "./anagram/test-puzzles";
import { earliestFirstPuzzleDate, findGame, gameBySlug, games, type GameSlug } from "./catalog";
import { place as placeNumber, smallPuzzle, twelveCell } from "./number-cross/test-puzzles";
import { gameRules, publicDefinitionFor, repeatKeyOf } from "./rules";
import { place, sudokuPuzzle } from "./sudoku/test-puzzles";
import { strike, strikePuzzle, STRUCK_CELLS } from "./sum-strike/test-puzzles";
import { puzzle803 } from "./target/test-puzzles";

interface GameContractFixture {
  puzzle: unknown;
  exposesSolution: boolean;
  startedSnapshot: unknown;
  moveDeps: unknown;
}

const fixtures: Record<GameSlug, GameContractFixture> = {
  "word-guess": {
    puzzle: { answer: "crane" },
    exposesSolution: false,
    startedSnapshot: { guesses: ["trace"] },
    moveDeps: { isValidGuess: (word: string) => word === "trace" || word === "crane" },
  },
  anagram: {
    puzzle: centralPuzzle,
    exposesSolution: false,
    startedSnapshot: { foundWords: ["race"] },
    moveDeps: undefined,
  },
  target: {
    puzzle: puzzle803,
    exposesSolution: false,
    startedSnapshot: { started: true, steps: [] },
    moveDeps: undefined,
  },
  "sum-strike": {
    puzzle: strikePuzzle,
    exposesSolution: true,
    startedSnapshot: { moves: [strike(STRUCK_CELLS[0]!)] },
    moveDeps: undefined,
  },
  sudoku: {
    puzzle: sudokuPuzzle,
    exposesSolution: false,
    startedSnapshot: { moves: [place(2, 4)] },
    moveDeps: undefined,
  },
  "number-cross": {
    puzzle: smallPuzzle,
    exposesSolution: false,
    startedSnapshot: { moves: [placeNumber(twelveCell, 12)] },
    moveDeps: undefined,
  },
};

const HOSTILE_INPUTS: readonly unknown[] = [
  null,
  undefined,
  [],
  ["a"],
  NaN,
  Infinity,
  -Infinity,
  "",
  42,
  true,
  {},
  {
    guesses: Array.from({ length: 100 }, () => "trace"),
    foundWords: Array.from({ length: 200 }, () => "race"),
    moves: Array.from({ length: 2000 }, () => ({ action: "undo" })),
    steps: Array.from({ length: 100 }, () => ({ left: 0, operator: "+", right: 1 })),
    tries: Array.from({ length: 200 }, () => [{ left: 0, operator: "+", right: 1 }]),
    revealed: false,
    started: true,
  },
];

describe("Game catalog", () => {
  it("lists every game in gameRules with matching slug", () => {
    expect(games.map((game) => game.slug).toSorted()).toEqual(Object.keys(gameRules).toSorted());
    for (const game of games) {
      expect(gameBySlug[game.slug]).toEqual(game);
      expect(gameRules[game.slug].game).toBe(game.slug);
    }
  });

  it("finds games by slug and rejects unknown or Object.prototype property names", () => {
    for (const game of games) expect(findGame(game.slug)).toEqual(game);
    expect(findGame("unknown")).toBeUndefined();
    expect(findGame("toString")).toBeUndefined();
    expect(findGame("__proto__")).toBeUndefined();
    expect(findGame("constructor")).toBeUndefined();
  });

  it("reports the earliest firstPuzzleDate across all games", () => {
    const expected = games.map((game) => game.firstPuzzleDate).toSorted()[0];
    expect(earliestFirstPuzzleDate()).toBe(expected);
  });
});

describe.each(games.map((game) => game.slug))("GameRules contract for %s", (slug) => {
  const rules = gameRules[slug] as {
    game: GameSlug;
    parsePuzzle(definition: unknown): unknown;
    repeatKeyOf(puzzle: unknown): string;
    publicDefinition(puzzle: unknown): unknown;
    startProgress(): unknown;
    hasStarted(progress: unknown): boolean;
    validateProgress(puzzle: unknown, snapshot: unknown, saved: unknown, deps: unknown): unknown;
    parseStoredProgress(puzzle: unknown, stored: unknown): unknown;
    extendsProgress(saved: unknown, next: unknown): boolean;
    outcomeOf(puzzle: unknown, progress: unknown): unknown;
    parseOutcome(stored: unknown): unknown;
    isFinished(outcome: unknown): boolean;
    countsTowardStreak(outcome: unknown): boolean;
  };
  const fixture = fixtures[slug];

  it("parses its fixture puzzle and exposes a non-empty repeat key", () => {
    const parsed = rules.parsePuzzle(fixture.puzzle);
    expect(parsed).toBeDefined();
    expect(rules.repeatKeyOf(parsed)).toBe(repeatKeyOf(slug, fixture.puzzle));
    expect(rules.repeatKeyOf(parsed).length).toBeGreaterThan(0);
  });

  it("omits solution from publicDefinition for games with hidden solutions", () => {
    const parsed = rules.parsePuzzle(fixture.puzzle);
    const pub = rules.publicDefinition(parsed);
    expect(pub).toEqual(publicDefinitionFor(slug, fixture.puzzle));
    expect(Object.hasOwn(pub as object, "solution")).toBe(fixture.exposesSolution);
  });

  it("starts unstarted with reflexive extendsProgress", () => {
    const start = rules.startProgress();
    expect(rules.hasStarted(start)).toBe(false);
    expect(rules.extendsProgress(start, start)).toBe(true);
  });

  it("round-trips validated progress and outcomes through JSON", () => {
    const parsed = rules.parsePuzzle(fixture.puzzle);
    const pub = rules.publicDefinition(parsed);
    const start = rules.startProgress();

    const validated = rules.validateProgress(pub, fixture.startedSnapshot, undefined, fixture.moveDeps);
    expect(validated).toBeDefined();
    expect(rules.hasStarted(validated)).toBe(true);
    expect(rules.extendsProgress(start, validated)).toBe(true);
    expect(rules.extendsProgress(validated, validated)).toBe(true);

    const storedProgress = rules.parseStoredProgress(pub, JSON.parse(JSON.stringify(validated)));
    expect(storedProgress).toEqual(validated);

    const outcome = rules.outcomeOf(pub, validated);
    const storedOutcome = rules.parseOutcome(JSON.parse(JSON.stringify(outcome)));
    expect(storedOutcome).toEqual(outcome);
  });

  it("rejects hostile inputs cleanly without throwing", () => {
    const parsed = rules.parsePuzzle(fixture.puzzle);
    const pub = rules.publicDefinition(parsed);

    for (const hostile of HOSTILE_INPUTS) {
      expect(rules.parsePuzzle(hostile)).toBeUndefined();
      expect(rules.parseStoredProgress(pub, hostile)).toBeUndefined();
      expect(rules.validateProgress(pub, hostile, undefined, fixture.moveDeps)).toBeUndefined();
      expect(rules.parseOutcome(hostile)).toBeUndefined();
    }
  });
});
