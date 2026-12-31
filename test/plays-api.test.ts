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
import { storePlaySavedWithBankedTries } from "./legacy-plays";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  newPlayer,
  publishFixturePuzzle,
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
    ["word-guess", () => ({ guesses: ["xyzzy"] })],
    ["anagram", () => ({ foundWords: ["clean"] })],
    ["target", () => ({ started: true, steps: [step(0, "+", 1)] })],
    ["sum-strike", () => ({ moves: [strike(STRUCK_CELLS[0]!), strike(STRUCK_CELLS[0]!)] })],
    ["sudoku", () => ({ moves: [place(GIVEN_CELL, 1)] })],
    ["number-cross", () => ({ moves: [{ ...solving()[0]!, cell: [9, 0] }] })],
  ] as const)("rejects invalid %s progress with 422 invalid_progress", async (game, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress(game, today(), progress());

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
    expect(response.headers.get("set-cookie")).not.toBeNull();
    expect(await response.json()).toEqual({ error: "progress_rewound", play: saved });
    expect(await (await player.loadPuzzle("word-guess", today())).json()).toMatchObject({
      play: { progress: earlier },
    });
  });

  it("adds Wordsmith words found elsewhere to the saved ones, whatever order they come in", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["acre", "care"] }));

    const play = await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["race", "acre"] }));

    expect(play.progress).toEqual({ foundWords: ["acre", "care", "race"], bonusWords: [] });
  });

  it("takes a Wordsmith bonus word apart from the found words, without changing the score", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["acre"] }));

    const play = await playFrom(
      await player.saveProgress("anagram", today(), { foundWords: ["acre"], bonusWords: ["eclat"] }),
    );

    expect(play.progress).toEqual({ foundWords: ["acre"], bonusWords: ["eclat"] });
    expect(play.outcome).toEqual({
      words: 1,
      score: 1,
      milestone: "warming-up",
      pangramsFound: 0,
      goalWordsFound: 1,
      bonusWordsFound: 1,
    });
  });

  it("keeps a play whose bonus word was later taken off the puzzle, and a stale tab's saves, without that word", async () => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["acre"], bonusWords: ["eclat"] }));
    await env.DB.prepare(
      `UPDATE puzzles SET definition = json_set(definition, '$.bonusWords', json('["cantle","lancer"]'))
       WHERE game = 'anagram'`,
    ).run();

    const loaded = await player.loadPuzzle("anagram", today());
    const fromStaleTab = await playFrom(
      await player.saveProgress("anagram", today(), { foundWords: ["acre", "care"], bonusWords: ["eclat", "lancer"] }),
    );

    expect(loaded.status).toBe(200);
    expect(await loaded.json()).toMatchObject({ play: { progress: { foundWords: ["acre"], bonusWords: [] } } });
    expect(fromStaleTab.progress).toEqual({ foundWords: ["acre", "care"], bonusWords: ["lancer"] });
  });

  it.each([
    ["a found word in neither list", { foundWords: ["acre", "clean"], bonusWords: [] }],
    ["a bonus word saved as a scoring word", { foundWords: ["acre", "eclat"] }],
  ])("refuses Wordsmith progress with %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("anagram", today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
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

  describe("a word taken out of the Guesswork guess list, such as a slur", () => {
    const removedWord = "squaw";

    it("is refused as a new guess, as not in the word list", async () => {
      const player = await newPlayer();

      const response = await player.saveProgress("word-guess", today(), { guesses: ["slate", removedWord] });

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({ error: "invalid_progress" });
    });

    it("stays in a play that guessed it before it was taken out, which carries on and finishes", async () => {
      const player = await newPlayer();
      await playFrom(await player.saveProgress("word-guess", today(), { guesses: ["slate"] }));
      // The play as saved when the word was still in the list.
      await env.DB.prepare("UPDATE plays SET progress = ?")
        .bind(JSON.stringify({ guesses: [removedWord] }))
        .run();

      const carriedOn = await playFrom(
        await player.saveProgress("word-guess", today(), { guesses: [removedWord, "slate"] }),
      );
      const finished = await playFrom(
        await player.saveProgress("word-guess", today(), { guesses: [removedWord, "slate", "crane"] }),
      );

      expect(carriedOn).toMatchObject({ status: "in_progress", progress: { guesses: [removedWord, "slate"] } });
      expect(finished).toMatchObject({
        status: "finished",
        progress: { guesses: [removedWord, "slate", "crane"] },
        outcome: { solved: true, guesses: 3 },
      });
    });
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

  it("refuses a divergent move log with 409 progress_rewound and the saved play", async () => {
    const player = await newPlayer();
    const saved = await playFrom(
      await player.saveProgress("sum-strike", today(), { moves: [strike(STRUCK_CELLS[0]!), strike(STRUCK_CELLS[1]!)] }),
    );

    const response = await player.saveProgress("sum-strike", today(), { moves: [strike(STRUCK_CELLS[1]!)] });

    expect(response.status).toBe(409);
    expect(response.headers.get("set-cookie")).not.toBeNull();
    expect(await response.json()).toEqual({ error: "progress_rewound", play: saved });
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

  it("refuses a divergent move log with 409 progress_rewound and the saved play", async () => {
    const player = await newPlayer();
    const saved = await playFrom(await player.saveProgress("sudoku", today(), { moves: solvingMoves.slice(0, 2) }));

    const response = await player.saveProgress("sudoku", today(), { moves: [solvingMoves[1]!] });

    expect(response.status).toBe(409);
    expect(response.headers.get("set-cookie")).not.toBeNull();
    expect(await response.json()).toEqual({ error: "progress_rewound", play: saved });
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

  it("refuses a divergent move log with 409 progress_rewound and the saved play", async () => {
    const player = await newPlayer();
    const saved = await playFrom(await player.saveProgress("number-cross", today(), { moves: solving().slice(0, 2) }));

    const response = await player.saveProgress("number-cross", today(), { moves: [solving()[1]!] });

    expect(response.status).toBe(409);
    expect(response.headers.get("set-cookie")).not.toBeNull();
    expect(await response.json()).toEqual({ error: "progress_rewound", play: saved });
  });
});

const solving = () => solvingNumberCrossMovesOn(today());
const mistake = () => wrongNumberCrossMoveOn(today());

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
});

describe("request validation and hardening on PUT .../play", () => {
  it.each([
    ["invalid JSON", "{not-json"],
    ["JSON null", "null"],
    ["a JSON array", "[]"],
    ["a JSON primitive", '"hello"'],
    ["missing localDate", JSON.stringify({ progress: { guesses: ["slate"] } })],
    ["malformed localDate", JSON.stringify({ progress: { guesses: ["slate"] }, localDate: "2027-3-10" })],
    [
      "a localDate not today anywhere on Earth",
      JSON.stringify({ progress: { guesses: ["slate"] }, localDate: daysFromToday(-2) }),
    ],
  ])("refuses %s with 400 invalid_request", async (_, body) => {
    const player = await newPlayer();

    const response = await player.request(`/api/v1/games/word-guess/puzzles/${today()}/play`, {
      method: "PUT",
      body,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("refuses unknown game slug with 404, malformed date with 400, and future puzzle with 404", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(1));
    const player = await newPlayer();
    const validBody = JSON.stringify({ progress: { guesses: ["slate"] }, localDate: today() });

    const [unknownGame, badDate, nonExistentDate, futurePuzzle] = await Promise.all([
      player.request(`/api/v1/games/chess/puzzles/${today()}/play`, { method: "PUT", body: validBody }),
      player.request("/api/v1/games/word-guess/puzzles/today/play", { method: "PUT", body: validBody }),
      player.request("/api/v1/games/word-guess/puzzles/2027-02-30/play", { method: "PUT", body: validBody }),
      player.saveProgress("word-guess", daysFromToday(1), { guesses: ["slate"] }),
    ]);

    expect(unknownGame.status).toBe(404);
    expect(await unknownGame.json()).toEqual({ error: "unknown_game" });
    expect(badDate.status).toBe(400);
    expect(await badDate.json()).toEqual({ error: "invalid_date" });
    expect(nonExistentDate.status).toBe(400);
    expect(await nonExistentDate.json()).toEqual({ error: "invalid_date" });
    expect(futurePuzzle.status).toBe(404);
    expect(await futurePuzzle.json()).toEqual({ error: "not_available" });
  });

  it("refuses bodies over 64 KiB with 413 without renewing the cookie", async () => {
    const player = await newPlayer();
    const oversized = JSON.stringify({
      progress: { guesses: ["a".repeat(65 * 1024)] },
      localDate: today(),
    });

    const response = await player.request(`/api/v1/games/word-guess/puzzles/${today()}/play`, {
      method: "PUT",
      body: oversized,
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "payload_too_large" });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each(["GET", "POST"] as const)(
    "answers %s on .../play with JSON 405, Allow: PUT and private, no-store",
    async (method) => {
      const player = await newPlayer();

      const response = await player.request(`/api/v1/games/word-guess/puzzles/${today()}/play`, { method });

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
});
