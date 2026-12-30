import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";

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
import { MAX_TRIES } from "../games/target/progress";
import { puzzle803, step } from "../games/target/test-puzzles";
import { createPlayRepository } from "../server/plays/play-repository";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  newPlayer,
  publishFixturePuzzle,
} from "./support";

const today = () => daysFromToday(0);

interface PlayView {
  status: string;
  progress: unknown;
  outcome: unknown;
  onTheDay: boolean;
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
    publishFixturePuzzle("word-guess", daysFromToday(-1)),
    publishFixturePuzzle("word-guess", daysFromToday(-8)),
  ]);
});

describe("saving progress", () => {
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
    ["target", { tries: [], revealed: false }],
    ["sum-strike", { moves: [] }],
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
    const after = await playFrom(await player.saveProgress("anagram", today(), { foundWords: everyWord }));

    expect(almostDone).toMatchObject({ status: "in_progress", onTheDay: false, outcome: { goalWordsFound: 6 } });
    expect(done).toMatchObject({ status: "finished", onTheDay: true, outcome: { goalWordsFound: 7, done: true } });
    expect(after).toMatchObject({ status: "finished", outcome: { words: 9, milestone: "every-word", done: true } });
  });

  it("refuses to save progress on a locked or unpublished puzzle", async () => {
    const player = await newPlayer();

    expect((await player.saveProgress("word-guess", daysFromToday(-8), { guesses: [] })).status).toBe(403);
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
  const banked108 = [step(0, "+", 1)];
  const banked807 = [step(0, "*", 1), step(6, "+", 2)];

  it("banks a try as the closest so far, then finishes the play when a try makes the target", async () => {
    const player = await newPlayer();

    const banked = await playFrom(
      await player.saveProgress("target", today(), { tries: [banked108], revealed: false }),
    );
    const solved = await playFrom(
      await player.saveProgress("target", today(), { tries: [banked108, puzzle803.solution], revealed: false }),
    );

    expect(banked).toMatchObject({ status: "in_progress", outcome: { solved: false, tries: 1, closestAway: 695 } });
    expect(solved).toMatchObject({
      status: "finished",
      onTheDay: true,
      outcome: { solved: true, revealed: false, tries: 2, numbersUsed: 3, par: 3, closestAway: 0 },
    });
  });

  it("rejects a reveal, since players can't reveal a solution", async () => {
    const player = await newPlayer();
    const saved = await playFrom(await player.saveProgress("target", today(), { tries: [banked807], revealed: false }));

    const response = await player.saveProgress("target", today(), { tries: [banked807], revealed: true });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
    expect(await (await player.loadPuzzle("target", today())).json()).toMatchObject({ play: saved });
  });

  it.each([
    ["a division with a remainder", { tries: [[step(2, "/", 4)]], revealed: false }],
    ["a number used twice", { tries: [[step(0, "*", 1), step(0, "+", 2)]], revealed: false }],
    ["a subtraction below zero", { tries: [[step(4, "-", 3)]], revealed: false }],
    ["a banked try that isn't closer", { tries: [banked807, banked108], revealed: false }],
    ["a try after the target was made", { tries: [puzzle803.solution, banked807], revealed: false }],
    ["more tries than the cap", { tries: Array.from({ length: MAX_TRIES + 1 }, () => banked108), revealed: false }],
    [
      "more steps than six numbers allow",
      { tries: [Array.from({ length: 6 }, () => step(0, "+", 1))], revealed: false },
    ],
    ["a malformed snapshot", { tries: banked108, revealed: false }],
  ])("rejects tampered Target progress: %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("target", today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });
});

/** Moves that are each allowed: circling and uncircling one kept cell in turn, so only the cap can refuse them. */
function togglingCircle(count: number) {
  return Array.from({ length: count }, (_, index) =>
    index % 2 === 0 ? circle(KEPT_CELLS[0]!) : uncircle(KEPT_CELLS[0]!),
  );
}

/** Today's Strikeout fixture is `strikePuzzle`: striking its `STRUCK_CELLS` solves it, striking a kept cell is a mistake. */
describe("saving Strikeout progress", () => {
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
  ])("rejects tampered Strikeout progress: %s", async (_, progress) => {
    const player = await newPlayer();

    const response = await player.saveProgress("sum-strike", today(), progress);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_progress" });
  });
});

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
    await repository.update({ ...stored, onTheDay: false }, stored.progress);

    expect(await (await player.loadPuzzle("anagram", today())).json()).toMatchObject({ play: { onTheDay: true } });
  });
});
