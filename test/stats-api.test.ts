import { beforeEach, describe, expect, it } from "vitest";

import type { GameSlug } from "../games/catalog";
import { restart, strike, STRUCK_CELLS, threeMistakes } from "../games/sum-strike/test-puzzles";
import { storePlaySavedWithBankedTries } from "./stored-target-plays";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  fixtureTargetPuzzleOn,
  newPlayer,
  publishFixturePuzzle,
  requestAsPlayer,
  solvingNumberCrossMovesOn,
  solvingSudokuMovesOn,
  wrongNumberCrossMoveOn,
} from "./support";

const today = () => daysFromToday(0);

/** A play of a puzzle, given the puzzle's date: each day has its own fixture answer and letters. */
type ProgressOn = (date: string) => unknown;

const solvedInOne: ProgressOn = (date) => ({ guesses: [fixtureAnswerOn(date)] });
const solvedInTwo: ProgressOn = (date) => ({ guesses: ["slate", fixtureAnswerOn(date)] });
const solvedInFour: ProgressOn = (date) => ({ guesses: ["slate", "pious", "house", fixtureAnswerOn(date)] });
const lost: ProgressOn = () => ({ guesses: ["slate", "pious", "house", "plant", "mouse", "light"] });
const stillGuessing: ProgressOn = () => ({ guesses: ["slate"] });

/** Fixture Wordsmith puzzles: max score 39, so "Getting going" is 2 points and "Wordy" 12. */
const pangramOnly: ProgressOn = (date) => ({ foundWords: fixtureAnagramPuzzleOn(date).pangrams }); // 14 points: Wordy
const twoShortWords: ProgressOn = () => ({ foundWords: ["acre", "care"] }); // 2 points: Getting going
const oneShortWord: ProgressOn = () => ({ foundWords: ["acre"] }); // 1 point: Warming up
const goalWordsOnly: ProgressOn = (date) => ({ foundWords: fixtureGoalWordsOn(date) }); // 37 points: Lexicon, done

/** Fixture Target puzzles share the numbers 100 8 7 5 3 2 (par 3); today's target is 803. */
const startedNotSolved: ProgressOn = () => ({ started: true, steps: [] });
const solvedOnPar: ProgressOn = (date) => ({ started: true, steps: fixtureTargetPuzzleOn(date).solution });
/** Today only: makes 803 as 100 × 8 + (5 − 2), with 4 numbers. */
const solvedOverParToday: ProgressOn = () => ({
  started: true,
  steps: [
    { left: 0, operator: "*", right: 1 },
    { left: 3, operator: "-", right: 5 },
    { left: 6, operator: "+", right: 7 },
  ],
});

/** Fixture Sum Strike puzzles strike out `strikePuzzle`'s cells every day, whatever their digits. */
const struckEveryCell: ProgressOn = () => ({ moves: STRUCK_CELLS.map(strike) });
const mistakeThenSolved: ProgressOn = () => ({ moves: [threeMistakes[0]!, ...STRUCK_CELLS.map(strike)] });
const restartedThenSolved: ProgressOn = () => ({ moves: [...threeMistakes, restart, ...STRUCK_CELLS.map(strike)] });
const oneStrike: ProgressOn = () => ({ moves: [strike(STRUCK_CELLS[0]!)] });

/** Sudoku fixtures fill the same empty cells every day, with the day's digits; the first move alone doesn't solve it. */
const solvedSudoku: ProgressOn = (date) => ({ moves: solvingSudokuMovesOn(date) });
const oneSudokuMove: ProgressOn = (date) => ({ moves: solvingSudokuMovesOn(date).slice(0, 1) });

const solvedNumberCross: ProgressOn = (date) => ({ moves: solvingNumberCrossMovesOn(date) });
const mistakeThenSolvedNumberCross: ProgressOn = (date) => ({
  moves: [wrongNumberCrossMoveOn(date), ...solvingNumberCrossMovesOn(date)],
});
const oneNumberCrossMistake: ProgressOn = (date) => ({ moves: [wrongNumberCrossMoveOn(date)] });

type Player = Awaited<ReturnType<typeof newPlayer>>;

async function expectSaved(response: Promise<Response>) {
  expect((await response).status).toBe(200);
}

/** Plays the puzzle from each of `daysAgo` on its own day, one after another. */
async function playOnTheDay(player: Player, game: GameSlug, daysAgo: number[], progress: ProgressOn) {
  await player.playEachOnTheDay(
    game,
    daysAgo.map((days) => ({ date: daysFromToday(-days), progress: progress(daysFromToday(-days)) })),
  );
}

async function playByNewPlayers(game: GameSlug, date: string, progresses: ProgressOn[]) {
  await Promise.all(
    progresses.map(async (progress) => expectSaved((await newPlayer()).saveProgress(game, date, progress(date)))),
  );
}

async function statsOf(player: Player, game: GameSlug) {
  const response = await player.stats();
  expect(response.status).toBe(200);
  const { games } = await response.json<{ games: { game: GameSlug }[] }>();
  return games.find((stats) => stats.game === game);
}

async function puzzleStats(game: string, date: string) {
  return requestAsPlayer(`/api/v1/games/${game}/puzzles/${date}/stats`);
}

beforeEach(async () => {
  const dates = [0, 1, 2, 3, 4, 5].map((days) => daysFromToday(-days));
  await Promise.all(
    dates.flatMap((date) => [
      publishFixturePuzzle("word-guess", date),
      publishFixturePuzzle("anagram", date),
      publishFixturePuzzle("target", date),
      publishFixturePuzzle("sum-strike", date),
      publishFixturePuzzle("sudoku", date),
      publishFixturePuzzle("number-cross", date),
    ]),
  );
});

describe("GET /api/v1/me/stats", () => {
  it("starts every game at zero for a new player", async () => {
    const player = await newPlayer();

    const response = await player.stats();

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      games: [
        {
          game: "word-guess",
          puzzlesPlayed: 0,
          currentStreak: 0,
          bestStreak: 0,
          finished: 0,
          wins: 0,
          winPercentage: 0,
          guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, X: 0 },
          currentWinStreak: 0,
          bestWinStreak: 0,
        },
        {
          game: "anagram",
          puzzlesPlayed: 0,
          currentStreak: 0,
          bestStreak: 0,
          puzzlesDone: 0,
          totalWordsFound: 0,
          pangramsFound: 0,
          bestScore: 0,
          puzzlesReachingMilestone: {
            "warming-up": 0,
            "getting-going": 0,
            "on-a-roll": 0,
            wordy: 0,
            wordsmith: 0,
            lexicon: 0,
            "every-word": 0,
          },
        },
        {
          game: "target",
          puzzlesPlayed: 0,
          currentStreak: 0,
          bestStreak: 0,
          solved: 0,
          solveRate: 0,
          onPar: 0,
        },
        {
          game: "sum-strike",
          puzzlesPlayed: 0,
          currentStreak: 0,
          bestStreak: 0,
          solved: 0,
          solveRate: 0,
          mistakeFreeSolves: 0,
          averageRestarts: 0,
        },
        {
          game: "sudoku",
          puzzlesPlayed: 0,
          currentStreak: 0,
          bestStreak: 0,
          solved: 0,
          solveRate: 0,
          solveRateByDifficulty: { medium: null, hard: null, expert: null },
        },
        {
          game: "number-cross",
          puzzlesPlayed: 0,
          currentStreak: 0,
          bestStreak: 0,
          solved: 0,
          solveRate: 0,
          solveRateBySize: { small: null, medium: null, large: null },
          mistakeFreeSolves: 0,
        },
      ],
    });
  });

  it("counts consecutive days played on the day, up to today", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [3, 2, 1, 0], solvedInOne);

    expect(await statsOf(player, "word-guess")).toMatchObject({ puzzlesPlayed: 4, currentStreak: 4, bestStreak: 4 });
  });

  it("keeps the streak alive while today's puzzle isn't done yet", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [2, 1], solvedInOne);
    await expectSaved(player.saveProgress("word-guess", today(), stillGuessing(today())));

    expect(await statsOf(player, "word-guess")).toMatchObject({ currentStreak: 2, bestStreak: 2 });
  });

  it("breaks the streak on a missed day but remembers the best one", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [5, 4, 3, 1], solvedInOne);

    expect(await statsOf(player, "word-guess")).toMatchObject({ currentStreak: 1, bestStreak: 3 });
  });

  it("ends the streak once yesterday was missed", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [3, 2], solvedInOne);

    expect(await statsOf(player, "word-guess")).toMatchObject({ currentStreak: 0, bestStreak: 2 });
  });

  it("doesn't count an earlier puzzle played later toward the streak", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [2], solvedInOne);
    await expectSaved(player.saveProgress("word-guess", daysFromToday(-1), solvedInOne(daysFromToday(-1))));

    expect(await statsOf(player, "word-guess")).toMatchObject({ puzzlesPlayed: 2, currentStreak: 0, bestStreak: 1 });
  });

  it("reports Guesswork wins, win percentage, guess distribution and win streaks", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [4], solvedInTwo);
    await playOnTheDay(player, "word-guess", [3], lost);
    await playOnTheDay(player, "word-guess", [2], solvedInOne);
    await playOnTheDay(player, "word-guess", [1], solvedInFour);
    await playOnTheDay(player, "word-guess", [0], solvedInTwo);

    expect(await statsOf(player, "word-guess")).toEqual({
      game: "word-guess",
      puzzlesPlayed: 5,
      currentStreak: 5,
      bestStreak: 5,
      finished: 5,
      wins: 4,
      winPercentage: 80,
      guessDistribution: { 1: 1, 2: 2, 3: 0, 4: 1, 5: 0, 6: 0, X: 1 },
      currentWinStreak: 3,
      bestWinStreak: 3,
    });
  });

  it("ends the win streak when today's puzzle is lost, but not the daily streak", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "word-guess", [2, 1], solvedInOne);
    await playOnTheDay(player, "word-guess", [0], lost);

    expect(await statsOf(player, "word-guess")).toMatchObject({
      currentStreak: 3,
      currentWinStreak: 0,
      bestWinStreak: 2,
    });
  });

  it("reports Wordsmith puzzles done, words, pangrams, best score and the milestones each puzzle reached", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "anagram", [3], goalWordsOnly);
    await playOnTheDay(player, "anagram", [2], goalWordsOnly);
    await playOnTheDay(player, "anagram", [1], pangramOnly);
    await playOnTheDay(player, "anagram", [0], twoShortWords);

    expect(await statsOf(player, "anagram")).toEqual({
      game: "anagram",
      puzzlesPlayed: 4,
      currentStreak: 0,
      bestStreak: 2,
      puzzlesDone: 2,
      totalWordsFound: 17,
      pangramsFound: 3,
      bestScore: 37,
      puzzlesReachingMilestone: {
        "warming-up": 4,
        "getting-going": 4,
        "on-a-roll": 3,
        wordy: 3,
        wordsmith: 2,
        lexicon: 2,
        "every-word": 0,
      },
    });
  });

  it("reports Target solves, solve % of started puzzles and puzzles on par", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "target", [2], startedNotSolved);
    await playOnTheDay(player, "target", [1], solvedOnPar);
    await playOnTheDay(player, "target", [0], solvedOverParToday);

    expect(await statsOf(player, "target")).toEqual({
      game: "target",
      puzzlesPlayed: 3,
      currentStreak: 2,
      bestStreak: 2,
      solved: 2,
      solveRate: 67,
      onPar: 1,
    });
  });

  it("counts a Target play saved with banked tries and solved as a solve with its numbers used", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "target", [1], solvedOnPar);
    await storePlaySavedWithBankedTries(player.playerId, "solvedInTwoTries");

    expect(await statsOf(player, "target")).toMatchObject({ puzzlesPlayed: 2, solved: 2, solveRate: 100, onPar: 1 });
  });

  it("reports Sum Strike solves out of started puzzles, solves with no mistake or restart, and average restarts", async () => {
    const player = await newPlayer();
    await playOnTheDay(player, "sum-strike", [2], struckEveryCell);
    await playOnTheDay(player, "sum-strike", [1], restartedThenSolved);
    await playOnTheDay(player, "sum-strike", [0], oneStrike);

    expect(await statsOf(player, "sum-strike")).toEqual({
      game: "sum-strike",
      puzzlesPlayed: 3,
      currentStreak: 2,
      bestStreak: 2,
      solved: 2,
      solveRate: 67,
      mistakeFreeSolves: 1,
      averageRestarts: 0.3,
    });
  });

  it("reports Sudoku solves out of started puzzles, overall and for each difficulty played", async () => {
    const player = await newPlayer();
    // Today is a Wednesday (hard), and the two days before it are medium.
    await playOnTheDay(player, "sudoku", [1, 0], solvedSudoku);
    await playOnTheDay(player, "sudoku", [2], oneSudokuMove);

    expect(await statsOf(player, "sudoku")).toEqual({
      game: "sudoku",
      puzzlesPlayed: 3,
      currentStreak: 2,
      bestStreak: 2,
      solved: 2,
      solveRate: 67,
      solveRateByDifficulty: { medium: 50, hard: 100, expert: null },
    });
  });

  it("reports Number Cross solves out of started puzzles, overall and for each size played, and mistake-free solves", async () => {
    const player = await newPlayer();
    // Today is a Wednesday (medium), and the two days before it are small.
    await playOnTheDay(player, "number-cross", [0], solvedNumberCross);
    await playOnTheDay(player, "number-cross", [1], mistakeThenSolvedNumberCross);
    await playOnTheDay(player, "number-cross", [2], oneNumberCrossMistake);

    expect(await statsOf(player, "number-cross")).toEqual({
      game: "number-cross",
      puzzlesPlayed: 3,
      currentStreak: 2,
      bestStreak: 2,
      solved: 2,
      solveRate: 67,
      solveRateBySize: { small: 50, medium: 100, large: null },
      mistakeFreeSolves: 1,
    });
  });

  it("measures streaks up to the player's local today", async () => {
    const player = await newPlayer({ timeZone: "Pacific/Kiritimati" });
    await playOnTheDay(player, "word-guess", [1], solvedInOne);

    // At noon UTC it is already tomorrow in Kiritimati (UTC+14), so yesterday's puzzle is two days back there.
    const response = await player.stats();
    const { games } = await response.json<{ games: { currentStreak: number }[] }>();

    expect(games[0]?.currentStreak).toBe(0);
  });
});

describe("GET /api/v1/games/:game/puzzles/:date/stats", () => {
  it("aggregates every player's Guesswork play of the puzzle", async () => {
    await playByNewPlayers("word-guess", today(), [solvedInTwo, solvedInTwo, lost, stillGuessing]);

    const response = await puzzleStats("word-guess", today());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      puzzle: { game: "word-guess", date: today(), number: expect.any(Number) },
      stats: {
        game: "word-guess",
        players: 4,
        completions: 3,
        solveRate: 67,
        guessDistribution: { 1: 0, 2: 2, 3: 0, 4: 0, 5: 0, 6: 0, X: 1 },
        guessDistributionShare: { 1: 0, 2: 67, 3: 0, 4: 0, 5: 0, 6: 0, X: 33 },
      },
      yourOutcome: null,
      yourPlayCounted: true,
    });
  });

  it("aggregates every player's Wordsmith play of the puzzle", async () => {
    await playByNewPlayers("anagram", daysFromToday(-1), [goalWordsOnly, pangramOnly, twoShortWords, oneShortWord]);

    const response = await puzzleStats("anagram", daysFromToday(-1));

    expect(await response.json()).toMatchObject({
      stats: {
        game: "anagram",
        players: 4,
        completions: 1,
        averageScore: 13.5,
        averageWords: 2.8,
        shareReachingMilestone: {
          "warming-up": 100,
          "getting-going": 75,
          "on-a-roll": 50,
          wordy: 50,
          wordsmith: 25,
          lexicon: 25,
          "every-word": 0,
        },
      },
    });
  });

  it("aggregates every player's Target play of the puzzle: solve % of every play, on par % of solves", async () => {
    await playByNewPlayers("target", today(), [solvedOnPar, solvedOverParToday, startedNotSolved]);
    // Plays saved before banking was removed: solved with 4 numbers, and started but not solved.
    await storePlaySavedWithBankedTries((await newPlayer()).playerId, "solvedInTwoTries");
    await storePlaySavedWithBankedTries((await newPlayer()).playerId, "bankedTwoTries");

    const response = await puzzleStats("target", today());

    expect((await response.json<{ stats: unknown }>()).stats).toEqual({
      game: "target",
      players: 5,
      completions: 3,
      solveRate: 60,
      shareOnPar: 33,
    });
  });

  it("aggregates every player's Sum Strike play of the puzzle", async () => {
    await playByNewPlayers("sum-strike", today(), [struckEveryCell, mistakeThenSolved, restartedThenSolved, oneStrike]);

    const response = await puzzleStats("sum-strike", today());

    expect(await response.json()).toMatchObject({
      stats: {
        game: "sum-strike",
        players: 4,
        completions: 3,
        solveRate: 75,
        shareMistakeFree: 33,
        averageRestarts: 0.3,
      },
    });
  });

  it("aggregates every player's Sudoku play of the puzzle", async () => {
    await playByNewPlayers("sudoku", today(), [solvedSudoku, solvedSudoku, oneSudokuMove]);

    const response = await puzzleStats("sudoku", today());

    expect((await response.json<{ stats: unknown }>()).stats).toEqual({
      game: "sudoku",
      players: 3,
      completions: 2,
      solveRate: 67,
    });
  });

  it("aggregates every player's Number Cross play of the puzzle", async () => {
    await playByNewPlayers("number-cross", today(), [
      solvedNumberCross,
      mistakeThenSolvedNumberCross,
      solvedNumberCross,
      oneNumberCrossMistake,
    ]);

    const response = await puzzleStats("number-cross", today());

    expect((await response.json<{ stats: unknown }>()).stats).toEqual({
      game: "number-cross",
      players: 4,
      completions: 3,
      solveRate: 75,
      shareMistakeFree: 67,
    });
  });

  it("counts a play as soon as it is saved, for everyone who asks", async () => {
    await expectSaved((await newPlayer()).saveProgress("word-guess", today(), solvedInOne(today())));
    const first = await puzzleStats("word-guess", today());
    const justFinished = await newPlayer();
    await expectSaved(justFinished.saveProgress("word-guess", today(), solvedInTwo(today())));

    const [second, asked] = await Promise.all([
      puzzleStats("word-guess", today()),
      justFinished.puzzleStats("word-guess", today()),
    ]);

    expect(first.headers.get("cache-control")).toBe("private, max-age=60");
    expect(await first.json()).toMatchObject({ stats: { players: 1 } });
    expect(await second.json()).toMatchObject({ stats: { players: 2, guessDistribution: { 1: 1, 2: 1 } } });
    expect(await asked.json()).toMatchObject({
      stats: { players: 2 },
      yourOutcome: { solved: true, guesses: 2 },
      yourPlayCounted: true,
    });
  });

  it("answers with the asking player's own outcome, counted in the stats", async () => {
    const player = await newPlayer();
    await expectSaved(player.saveProgress("word-guess", today(), solvedInTwo(today())));

    const response = await player.puzzleStats("word-guess", today());

    expect(await response.json()).toMatchObject({
      stats: { players: 1, guessDistribution: { 2: 1 } },
      yourOutcome: { solved: true, guesses: 2 },
      yourPlayCounted: true,
    });
  });

  it("follows a play as it changes, taking its old outcome out of the stats", async () => {
    const player = await newPlayer();
    await expectSaved(player.saveProgress("word-guess", today(), stillGuessing(today())));
    const whileGuessing = await puzzleStats("word-guess", today());
    await expectSaved(player.saveProgress("word-guess", today(), solvedInTwo(today())));

    const afterSolving = await puzzleStats("word-guess", today());

    expect(await whileGuessing.json()).toMatchObject({ stats: { players: 1, completions: 0, solveRate: 0 } });
    expect(await afterSolving.json()).toMatchObject({
      stats: { players: 1, completions: 1, solveRate: 100, guessDistribution: { 2: 1, X: 0 } },
    });
  });

  it("answers a player who hasn't played with no outcome of their own", async () => {
    await expectSaved((await newPlayer()).saveProgress("word-guess", today(), solvedInOne(today())));

    const response = await puzzleStats("word-guess", today());

    expect(await response.json()).toMatchObject({ stats: { players: 1 }, yourOutcome: null, yourPlayCounted: true });
  });

  it("follows the same access rules as the puzzle", async () => {
    await publishFixturePuzzle("word-guess", daysFromToday(-8));

    expect((await puzzleStats("word-guess", daysFromToday(-8))).status).toBe(200);
    expect((await puzzleStats("word-guess", daysFromToday(1))).status).toBe(404);
    expect((await puzzleStats("word-guess", daysFromToday(-6))).status).toBe(404);
    expect((await puzzleStats("chess", today())).status).toBe(404);
  });
});
