import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_MOVES as SUDOKU_MAX_MOVES } from "../games/sudoku/progress";
import {
  clear as clearSudokuCell,
  EMPTY_CELL,
  GIVEN_CELL,
  note,
  place,
  solutionAt,
  solvingMoves,
  undo,
} from "../games/sudoku/test-puzzles";
import { MAX_MOVES } from "../games/sum-strike/progress";
import {
  circle,
  KEPT_CELLS,
  restart,
  strike,
  STRUCK_CELLS,
  threeMistakes,
  uncircle,
} from "../games/sum-strike/test-puzzles";
import { puzzle803, step } from "../games/target/test-puzzles";
import { createPlayRepository } from "../server/plays/play-repository";
import { storePlaySavedWithBankedTries } from "./stored-target-plays";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  fixtureNumberCrossPuzzleOn,
  newPlayer,
  playerCookies,
  publishFixturePuzzle,
  requestAsPlayer,
  solvingNumberCrossMovesOn,
  wrongNumberCrossMoveOn,
} from "./support";

const today = () => daysFromToday(0);

interface PlayView {
  status: string;
  progress: unknown;
  outcome: unknown;
  onTheDay: boolean;
  updatedAt: string;
  finishedAt: string | null;
}

async function playFrom(response: Response): Promise<PlayView> {
  expect(response.status).toBe(200);
  return (await response.json<{ play: PlayView }>()).play;
}

beforeEach(async () => {
  await Promise.all([
    publishFixturePuzzle("word-guess", today()),
    publishFixturePuzzle("anagram", today()),
    publishFixturePuzzle("target", today()),
    publishFixturePuzzle("sum-strike", today()),
    publishFixturePuzzle("sudoku", today()),
    publishFixturePuzzle("number-cross", today()),
    publishFixturePuzzle("word-guess", daysFromToday(-1)),
  ]);
});

describe("saving progress", () => {
  it("saving the same progress again changes nothing, so the play isn't rewritten", async () => {
    const player = await newPlayer();
    const first = await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["slate"] }));

    vi.setSystemTime(new Date(Date.now() + 60_000));
    const again = await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["slate"] }));

    expect(again).toEqual(first);
    expect(again.updatedAt).toBe(first.updatedAt);
  });

  it("today's puzzle is returned with no play before the player starts", async () => {
    const player = await newPlayer();

    const response = await player.loadPuzzle("word-guess", today());

    expect(await response.json()).toMatchObject({ puzzle: { definition: { answer: "crane" } }, play: null });
  });

  it("saving progress then reloading the puzzle returns it", async () => {
    const player = await newPlayer();

    const saved = await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["SLATE "] }));
    const reloaded = await (await player.loadPuzzle("word-guess", today())).json<{ play: PlayView }>();

    expect(saved).toMatchObject({ status: "in_progress", progress: { guesses: ["slate"] } });
    expect(saved.outcome).toEqual({ solved: false, guesses: 1 });
    expect(reloaded.play).toEqual(saved);
  });

  it("finishes a Guesswork play when the answer is found", async () => {
    const player = await newPlayer();

    const play = await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["slate", "crane"] }));

    expect(play).toMatchObject({ status: "finished", outcome: { solved: true, guesses: 2 } });
    expect(play.finishedAt).not.toBeNull();
  });

  it("keeps each player's play to themselves", async () => {
    const first = await newPlayer();
    const second = await newPlayer();
    await first.saveProgress("word-guess", today(), { guesses: ["slate"] });

    expect(await (await second.loadPuzzle("word-guess", today())).json()).toMatchObject({ play: null });
  });

  it.each([
    ["word-guess", { guesses: [] }],
    ["anagram", { foundWords: [] }],
    ["target", { started: false, steps: [] }],
    ["sum-strike", { moves: [] }],
    ["sudoku", { moves: [] }],
    ["number-cross", { moves: [] }],
  ] as const)("refuses to start a %s play with no moves", async (game, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress(game, today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "no_moves" });
    expect(await (await player.loadPuzzle(game, today())).json()).toMatchObject({ play: null });
  });

  it.each([
    ["a guess that is not a word", "word-guess", { guesses: ["xyzzy"] }],
    ["guesses after the game is won", "word-guess", { guesses: ["crane", "slate"] }],
    ["a word that is not in the puzzle", "anagram", { foundWords: ["clean"] }],
    ["a word found twice", "anagram", { foundWords: ["acre", "acre"] }],
    ["a malformed snapshot", "anagram", { words: ["acre"] }],
  ] as const)("rejects tampered progress: %s", async (_, game, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress(game, today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });

  it.each([
    ["dropping a guess", { guesses: ["slate", "pious"] }, { guesses: ["slate"] }],
    ["changing a guess", { guesses: ["slate"] }, { guesses: ["pious"] }],
  ])("refuses to rewind Guesswork progress, answering with the saved play: %s", async (_, earlier, later) => {
    const player = await newPlayer();
    const saved = await playFrom(await player.saveProgress("word-guess", today(), earlier));

    const response = await player.saveProgress("word-guess", today(), later);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "progress_rewound", play: saved });
    expect(await (await player.loadPuzzle("word-guess", today())).json()).toMatchObject({
      play: { progress: earlier },
    });
  });

  it("adds Wordsmith words found elsewhere to the saved ones, whatever order they come in", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["acre", "care"] }));

    const play = await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["race", "acre"] }));

    expect(play.progress).toEqual({ foundWords: ["acre", "care", "race"] });
  });

  it("finishes a Wordsmith play once every goal word is found, and keeps taking words after", async () => {
    const player = await newPlayer();
    const goalWords = fixtureGoalWordsOn(today());
    const almostDone = await playFrom(
      await player.saveProgress("anagram", today(), { foundWords: goalWords.slice(1) }),
    );
    const done = await playFrom(await player.saveProgress("anagram", today(), { foundWords: goalWords }));

    const everyWord = fixtureAnagramPuzzleOn(today()).words;
    vi.setSystemTime(Date.now() + 60_000);
    const after = await playFrom(await player.saveProgress("anagram", today(), { foundWords: everyWord }));

    expect(almostDone).toMatchObject({ status: "in_progress", onTheDay: false, outcome: { goalWordsFound: 6 } });
    expect(done).toMatchObject({ status: "finished", onTheDay: true, outcome: { goalWordsFound: 7 } });
    expect(after).toMatchObject({
      status: "finished",
      outcome: { words: 9, milestone: "every-word", goalWordsFound: 7 },
    });
    expect(almostDone.finishedAt).toBeNull();
    expect(done.finishedAt).toBe(done.updatedAt);
    expect(after.finishedAt).toBe(done.finishedAt);
    expect(after.updatedAt).not.toBe(done.updatedAt);
  });

  it("refuses to save progress on an unpublished puzzle", async () => {
    const player = await newPlayer();

    expect((await player.saveProgress("anagram", daysFromToday(-1), { foundWords: [] })).status).toBe(404);
  });

  it("treats a stored puzzle that no longer parses as a server error, not the player's fault", async () => {
    const player = await newPlayer();
    await env.DB.prepare("UPDATE puzzles SET definition = '{}' WHERE game = 'word-guess'").run();

    const response = await player.saveProgress("word-guess", today(), { guesses: ["slate"] });

    expect(response.status).toBe(500);
  });

  it("keeps a saved play going when a word it used has since left the guess list", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["slate"] }));
    // As if a later word-list build had dropped "slate" after it was guessed: store a guess the list never had.
    await env.DB.prepare(`UPDATE plays SET progress = '{"guesses":["xyzzy"]}'`).run();

    const play = await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["xyzzy", "crane"] }));

    expect(play).toMatchObject({ status: "finished", progress: { guesses: ["xyzzy", "crane"] } });
  });

  it("refuses a local date that is not today anywhere on Earth", async () => {
    const player = await newPlayer();

    const response = await player.saveProgress("word-guess", today(), { guesses: [] }, daysFromToday(-2));

    expect(response.status).toBe(400);
  });
});

/** Today's Target fixture is `puzzle803`: 100 8 7 5 3 2, target 803, par 3 (100 × 8 + 3). */
describe("saving Target progress", () => {
  const solve = { started: true, steps: puzzle803.solution };
  /** 100 × 8 + (5 − 2) = 803, with 4 numbers. */
  const solvedWithFour = [step(0, "*", 1), step(3, "-", 5), step(6, "+", 7)];

  it("saves a started play, then finishes it with a solve", async () => {
    const player = await newPlayer();

    const started = await playFrom(await player.saveProgress("target", today(), { started: true, steps: [] }));
    const solved = await playFrom(await player.saveProgress("target", today(), solve));

    expect(started).toMatchObject({
      status: "in_progress",
      onTheDay: false,
      progress: { started: true, steps: [] },
      outcome: { solved: false, numbersUsed: null, par: 3 },
    });
    expect(solved).toMatchObject({
      status: "finished",
      onTheDay: true,
      progress: solve,
      outcome: { solved: true, numbersUsed: 3, par: 3 },
    });
  });

  it("never unstarts a started play", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("target", today(), { started: true, steps: [] }));

    const response = await player.saveProgress("target", today(), { started: false, steps: [] });

    expect(response.status).toBe(409);
  });

  it("never changes a solve", async () => {
    const player = await newPlayer();
    const saved = await playFrom(await player.saveProgress("target", today(), solve));

    const response = await player.saveProgress("target", today(), { started: true, steps: solvedWithFour });

    expect(response.status).toBe(409);
    expect(await (await player.loadPuzzle("target", today())).json()).toMatchObject({ play: saved });
  });

  it.each([
    ["a try that misses the target", { started: true, steps: [step(0, "+", 1)] }],
    ["a division with a remainder", { started: true, steps: [step(2, "/", 4)] }],
    ["a number used twice", { started: true, steps: [step(0, "*", 1), step(0, "+", 2)] }],
    ["a subtraction below zero", { started: true, steps: [step(4, "-", 3)] }],
    ["a step after the target was made", { started: true, steps: [...puzzle803.solution, step(2, "+", 3)] }],
    ["more steps than six numbers allow", { started: true, steps: Array.from({ length: 6 }, () => step(0, "+", 1)) }],
    ["a solve that isn't started", { started: false, steps: puzzle803.solution }],
    ["a malformed snapshot", { started: true, steps: step(0, "+", 1) }],
  ])("rejects tampered Target progress: %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("target", today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });
});

/** Rows stored by production before banking was removed: see `PLAYS_SAVED_WITH_BANKED_TRIES`. */
describe("Target plays saved with banked tries", () => {
  it("lets a play that wasn't solved be solved, saving the solve alone", async () => {
    const player = await newPlayer();
    await storePlaySavedWithBankedTries(player.playerId, "bankedTwoTries");

    const solved = await playFrom(
      await player.saveProgress("target", today(), { started: true, steps: puzzle803.solution }),
    );

    expect(solved).toMatchObject({
      status: "finished",
      progress: { started: true, steps: puzzle803.solution },
      outcome: { solved: true, numbersUsed: 3, par: 3 },
    });
  });

  it("keeps a solved play's solve: another one is refused with the normalized play", async () => {
    const player = await newPlayer();
    await storePlaySavedWithBankedTries(player.playerId, "solvedInTwoTries");
    const solveOnPar = { started: true, steps: puzzle803.solution };

    const reloaded = await (await player.loadPuzzle("target", today())).json<{ play: PlayView }>();
    const response = await player.saveProgress("target", today(), solveOnPar);

    expect(reloaded.play).toMatchObject({
      status: "finished",
      progress: {
        started: true,
        steps: [
          { left: 0, operator: "*", right: 1 },
          { left: 3, operator: "-", right: 5 },
          { left: 6, operator: "+", right: 7 },
        ],
      },
      outcome: { solved: true, numbersUsed: 4, par: 3 },
    });
    expect(response.status).toBe(409);
    expect(response.headers.get("set-cookie")).not.toBeNull();
    expect(await response.json()).toEqual({ error: "progress_rewound", play: reloaded.play });
  });
});

/** Moves that are each allowed: circling and uncircling one kept cell in turn, so only the cap can refuse them. */
function togglingCircle(count: number) {
  return Array.from({ length: count }, (_, index) =>
    index % 2 === 0 ? circle(KEPT_CELLS[0]!) : uncircle(KEPT_CELLS[0]!),
  );
}

/** Today's Sum Strike fixture is `strikePuzzle`: striking its `STRUCK_CELLS` solves it, striking a kept cell is a mistake. */
describe("saving Sum Strike progress", () => {
  it("saves strikes and mistakes, and finishes the play once every struck cell is struck", async () => {
    const player = await newPlayer();

    const started = await playFrom(
      await player.saveProgress("sum-strike", today(), { moves: [strike(STRUCK_CELLS[0]!), strike(KEPT_CELLS[0]!)] }),
    );
    const solved = await playFrom(
      await player.saveProgress("sum-strike", today(), {
        moves: [strike(STRUCK_CELLS[0]!), strike(KEPT_CELLS[0]!), ...STRUCK_CELLS.slice(1).map(strike)],
      }),
    );

    expect(started).toMatchObject({ status: "in_progress", outcome: { solved: false, mistakes: 1, restarts: 0 } });
    expect(solved).toMatchObject({ status: "finished", onTheDay: true, outcome: { solved: true, mistakes: 1 } });
  });

  it("keeps a play going after every life is lost, until a restart", async () => {
    const player = await newPlayer();

    const outOfLives = await playFrom(await player.saveProgress("sum-strike", today(), { moves: threeMistakes }));
    const restarted = await playFrom(
      await player.saveProgress("sum-strike", today(), { moves: [...threeMistakes, restart] }),
    );

    expect(outOfLives).toMatchObject({ status: "in_progress", outcome: { solved: false, mistakes: 3 } });
    expect(restarted.outcome).toEqual({ solved: false, mistakes: 0, restarts: 1 });
  });

  it("saves a log of exactly the most moves a play can take", async () => {
    const player = await newPlayer();

    const play = await playFrom(await player.saveProgress("sum-strike", today(), { moves: togglingCircle(MAX_MOVES) }));

    expect((play.progress as { moves: unknown[] }).moves).toHaveLength(MAX_MOVES);
  });

  it.each([
    ["a cell struck twice", { moves: [strike(STRUCK_CELLS[0]!), strike(STRUCK_CELLS[0]!)] }],
    ["a restart with lives left", { moves: [strike(KEPT_CELLS[0]!), restart] }],
    ["a move after every life is lost", { moves: [...threeMistakes, circle(STRUCK_CELLS[0]!)] }],
    ["a move after the solve", { moves: [...STRUCK_CELLS.map(strike), circle(KEPT_CELLS[0]!)] }],
    ["a cell off the grid", { moves: [{ action: "strike", cell: [7, 0] }] }],
    ["one move more than the cap", { moves: togglingCircle(MAX_MOVES + 1) }],
  ])("rejects tampered Sum Strike progress: %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("sum-strike", today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });
});

/** Notes that are each allowed: noting and unnoting one digit in an empty cell in turn, so only the cap can refuse them. */
function togglingNote(count: number) {
  return Array.from({ length: count }, () => note(EMPTY_CELL, 1));
}

/** A digit that isn't the solution's in the empty cell, and clashes with nothing in the grid when it's otherwise solved. */
const wrongDigit = solutionAt(EMPTY_CELL) === 9 ? 1 : solutionAt(EMPTY_CELL) + 1;

/** Today's Sudoku fixture is `sudokuPuzzle`, a hard one: filling its empty cells with its solution solves it. */
describe("saving Sudoku progress", () => {
  it("saves placed digits, and finishes the play once the grid is solved", async () => {
    const player = await newPlayer();

    const started = await playFrom(await player.saveProgress("sudoku", today(), { moves: solvingMoves.slice(0, 1) }));
    const solved = await playFrom(await player.saveProgress("sudoku", today(), { moves: solvingMoves }));

    expect(started).toMatchObject({ status: "in_progress", outcome: { solved: false, difficulty: "hard" } });
    expect(solved).toMatchObject({ status: "finished", onTheDay: true, outcome: { solved: true, difficulty: "hard" } });
  });

  it("keeps a full grid with a clash going until the clash is put right", async () => {
    const player = await newPlayer();
    const lastCellWrong = solvingMoves.map((move) =>
      move.action === "place" && move.cell === EMPTY_CELL ? place(EMPTY_CELL, wrongDigit) : move,
    );

    const full = await playFrom(await player.saveProgress("sudoku", today(), { moves: lastCellWrong }));
    const putRight = await playFrom(
      await player.saveProgress("sudoku", today(), {
        moves: [...lastCellWrong, clearSudokuCell(EMPTY_CELL), place(EMPTY_CELL, solutionAt(EMPTY_CELL))],
      }),
    );

    expect(full).toMatchObject({ status: "in_progress", outcome: { solved: false } });
    expect(putRight).toMatchObject({ status: "finished", outcome: { solved: true } });
  });

  it("saves notes, clears and undos, and a log of exactly the most moves a play can take", async () => {
    const player = await newPlayer();

    const edited = await playFrom(
      await player.saveProgress("sudoku", today(), {
        moves: [note(EMPTY_CELL, 4), place(EMPTY_CELL, 4), clearSudokuCell(EMPTY_CELL), undo],
      }),
    );
    const capped = await playFrom(
      await (await newPlayer()).saveProgress("sudoku", today(), { moves: togglingNote(SUDOKU_MAX_MOVES) }),
    );

    expect((edited.progress as { moves: unknown[] }).moves).toHaveLength(4);
    expect((capped.progress as { moves: unknown[] }).moves).toHaveLength(SUDOKU_MAX_MOVES);
  });

  it.each([
    ["a digit placed on a given", { moves: [place(GIVEN_CELL, 1)] }],
    ["an empty cell cleared", { moves: [clearSudokuCell(EMPTY_CELL)] }],
    ["a note in a filled cell", { moves: [place(EMPTY_CELL, 4), note(EMPTY_CELL, 1)] }],
    ["an undo with nothing to undo", { moves: [undo] }],
    ["a move after the solve", { moves: [...solvingMoves, undo] }],
    ["a cell off the grid", { moves: [{ action: "place", cell: 81, digit: 1 }] }],
    ["a digit that isn't 1 to 9", { moves: [{ action: "place", cell: EMPTY_CELL, digit: 0 }] }],
    ["one move more than the cap", { moves: togglingNote(SUDOKU_MAX_MOVES + 1) }],
  ])("rejects tampered Sudoku progress: %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("sudoku", today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });
});

/** Today's Number Cross fixture is a medium pool puzzle: placing each blank's own number solves it. */
describe("saving Number Cross progress", () => {
  it("saves placed numbers and mistakes, and finishes the play once every blank is filled", async () => {
    const player = await newPlayer();

    const started = await playFrom(await player.saveProgress("number-cross", today(), { moves: [mistake()] }));
    const solved = await playFrom(
      await player.saveProgress("number-cross", today(), { moves: [mistake(), ...solving()] }),
    );

    expect(started).toMatchObject({
      status: "in_progress",
      outcome: { solved: false, mistakes: 1, restarts: 0, size: "medium" },
    });
    expect(solved).toMatchObject({ status: "finished", onTheDay: true, outcome: { solved: true, mistakes: 1 } });
  });

  it.each([
    ["a number placed in a given square", () => ({ moves: [{ ...solving()[0]!, cell: givenNumberCrossCell() }] })],
    ["a number the bank doesn't have", () => ({ moves: [{ ...solving()[0]!, number: numberNotInBank() }] })],
    ["the same wrong number twice in one square", () => ({ moves: [mistake(), mistake()] })],
    ["a restart with lives left", () => ({ moves: [mistake(), { action: "restart" }] })],
    ["a move after the solve", () => ({ moves: [...solving(), mistake()] })],
    ["a square off every grid", () => ({ moves: [{ ...solving()[0]!, cell: [9, 0] }] })],
  ])("rejects tampered Number Cross progress: %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("number-cross", today(), progress());

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });
});

const solving = () => solvingNumberCrossMovesOn(today());
const mistake = () => wrongNumberCrossMoveOn(today());

/** A number square of today's Number Cross fixture that isn't a blank. */
function givenNumberCrossCell(): [number, number] {
  const { grid, blanks } = fixtureNumberCrossPuzzleOn(today());
  for (const [row, squares] of grid.entries()) {
    for (const [column, square] of squares.entries()) {
      const isBlank = blanks.some((blank) => blank[0] === row && blank[1] === column);
      if (typeof square === "number" && !isBlank) return [row, column];
    }
  }
  throw new Error("Every number square is a blank");
}

function numberNotInBank(): number {
  const bank = new Set(solvingNumberCrossMovesOn(today()).map((move) => move.number));
  return Array.from({ length: 99 }, (_, index) => index + 1).find((number) => !bank.has(number))!;
}

describe("the daily streak flag", () => {
  it("is set when a play qualifies on the puzzle's own date", async () => {
    const player = await newPlayer();

    const play = await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["crane"] }));

    expect(play.onTheDay).toBe(true);
  });

  it("is not set for a play that qualifies on a later day", async () => {
    const player = await newPlayer();

    const yesterday = daysFromToday(-1);
    const play = await playFrom(
      await player.saveProgress("word-guess", yesterday, { guesses: [fixtureAnswerOn(yesterday)] }),
    );

    expect(play.onTheDay).toBe(false);
  });

  it("is not set while a play has not yet qualified", async () => {
    const player = await newPlayer();

    const play = await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["acre"] }));

    expect(play.onTheDay).toBe(false);
  });

  it("stays set once earned, even when the player carries on the next day", async () => {
    const player = await newPlayer();
    const goalWords = fixtureGoalWordsOn(today());
    await player.saveProgress("anagram", today(), { foundWords: goalWords });

    const nextDay = daysFromToday(1);
    const wordOutsideGoal = fixtureAnagramPuzzleOn(today()).words.find((word) => !goalWords.includes(word));
    const play = await playFrom(
      await player.saveProgress("anagram", today(), { foundWords: [...goalWords, wordOutsideGoal] }, nextDay),
    );

    expect(play).toMatchObject({ onTheDay: true, outcome: { words: 8 } });
  });

  it("is never cleared by a save that read the play before it was earned", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("anagram", today(), { foundWords: fixtureGoalWordsOn(today()) }));
    // As if a save from the next day had read the play just before the flag was set, and landed after.
    const repository = createPlayRepository(env.DB);
    const row = await env.DB.prepare("SELECT puzzle_id FROM plays WHERE player_id = ? AND game = 'anagram'")
      .bind(player.playerId)
      .first<{ puzzle_id: string }>();
    const stored = row && (await repository.find(player.playerId, row.puzzle_id));
    if (!stored?.onTheDay) throw new Error("Expected a play that counted on the day");
    await repository.update({ ...stored, onTheDay: false }, stored.version);

    expect(await (await player.loadPuzzle("anagram", today())).json()).toMatchObject({ play: { onTheDay: true } });
  });
});

describe("request hardening on PUT .../play", () => {
  it("refuses bodies over 64 KiB with 413 without renewing the cookie", async () => {
    const player = await newPlayer();
    const oversized = JSON.stringify({
      progress: { guesses: ["a".repeat(65 * 1024)] },
      localDate: today(),
    });

    const response = await requestAsPlayer(
      `/api/v1/games/word-guess/puzzles/${today()}/play`,
      playerCookies({ playerId: player.playerId }),
      { method: "PUT", body: oversized },
      player.address,
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "payload_too_large" });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each(["GET", "POST"] as const)(
    "answers %s on .../play with JSON 405, Allow: PUT and private, no-store",
    async (method) => {
      const player = await newPlayer();

      const response = await requestAsPlayer(
        `/api/v1/games/word-guess/puzzles/${today()}/play`,
        playerCookies({ playerId: player.playerId }),
        { method },
        player.address,
      );

      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("PUT");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(await response.json()).toEqual({ error: "method_not_allowed" });
    },
  );

  it("does not renew Set-Cookie on 400, 404 or 422 responses", async () => {
    const player = await newPlayer();

    const responses = await Promise.all([
      player.saveProgress("word-guess", today(), { guesses: [] }, daysFromToday(-2)), // 400
      player.saveProgress("anagram", daysFromToday(-1), { foundWords: ["acre"] }), // 404
      player.saveProgress("word-guess", today(), { guesses: [] }), // 422
    ]);

    expect(responses.map((response) => response.status)).toEqual([400, 404, 422]);
    expect(responses.map((response) => response.headers.get("set-cookie"))).toEqual([null, null, null]);
  });

  it("uses the play version column for optimistic locking", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["slate"] }));
    const repository = createPlayRepository(env.DB);
    const row = await env.DB.prepare("SELECT puzzle_id FROM plays WHERE player_id = ? AND game = 'word-guess'")
      .bind(player.playerId)
      .first<{ puzzle_id: string }>();
    const stored = (await repository.find(player.playerId, row!.puzzle_id))!;

    expect(stored.version).toBe(1);
    expect(await repository.update({ ...stored, status: "in_progress" }, 999)).toBe(false);
    expect(await repository.update({ ...stored, status: "in_progress" }, 1)).toBe(true);
    expect((await repository.find(player.playerId, row!.puzzle_id))?.version).toBe(2);
  });
});
