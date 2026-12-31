import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { type GameSlug, games } from "../games/catalog";
import { restart, strike, STRUCK_CELLS, threeMistakes } from "../games/sum-strike/test-puzzles";
import { createServices } from "../server/services";
import { createPuzzleStatsProjection } from "../server/stats/puzzle-stats";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  fixtureTargetPuzzleOn,
  newPlayer,
  publishFixturePuzzle,
  requestAsPlayer,
  numberCrossMistakesOn,
  solvingNumberCrossMovesOn,
  solvingSudokuMovesOn,
  wrongNumberCrossMoveOn,
} from "./support";

/** Ways a player can play the puzzle of each game on `today`: the progress they save, one save after another. */
const playPathsOn = (today: string): Record<GameSlug, unknown[][]> => ({
  "word-guess": [
    [["slate"], ["slate", "pious"], ["slate", "pious", fixtureAnswerOn(today)]],
    [[fixtureAnswerOn(today)]],
    [1, 2, 3, 4, 5, 6].map((count) => ["slate", "pious", "house", "plant", "mouse", "light"].slice(0, count)),
  ].map((path) => path.map((guesses) => ({ guesses }))),
  anagram: [
    [["acre"], ["acre", "care"], ["acre", "care", ...fixtureAnagramPuzzleOn(today).pangrams]],
    [["race"], fixtureGoalWordsOn(today)],
  ].map((path) => path.map((foundWords) => ({ foundWords }))),
  target: [
    [[], fixtureTargetPuzzleOn(today).solution],
    [
      [],
      [
        { left: 0, operator: "*", right: 1 },
        { left: 3, operator: "-", right: 5 },
        { left: 6, operator: "+", right: 7 },
      ],
    ],
  ].map((path) => path.map((steps) => ({ started: true, steps }))),
  "sum-strike": [
    [[strike(STRUCK_CELLS[0]!)], STRUCK_CELLS.map(strike)],
    [
      threeMistakes.slice(0, 1),
      threeMistakes,
      [...threeMistakes, restart],
      [...threeMistakes, restart, ...STRUCK_CELLS.map(strike)],
    ],
  ].map((path) => path.map((moves) => ({ moves }))),
  sudoku: [
    [solvingSudokuMovesOn(today).slice(0, 1), solvingSudokuMovesOn(today).slice(0, 5), solvingSudokuMovesOn(today)],
  ].map((path) => path.map((moves) => ({ moves }))),
  "number-cross": [
    [solvingNumberCrossMovesOn(today).slice(0, 1), solvingNumberCrossMovesOn(today)],
    [[wrongNumberCrossMoveOn(today)], [wrongNumberCrossMoveOn(today), ...solvingNumberCrossMovesOn(today)]],
    [
      numberCrossMistakesOn(today, 3),
      [...numberCrossMistakesOn(today, 3), { action: "restart" }],
      [...numberCrossMistakesOn(today, 3), { action: "restart" }, ...solvingNumberCrossMovesOn(today)],
    ],
  ].map((path) => path.map((moves) => ({ moves }))),
});

/** A small seeded random number generator (mulberry32), so a failing sequence can be played again. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Players each take a random path part of the way, in a random order, a few saves at a time (some by the same player,
 * so one can lose to the other), sometimes sending the same progress again.
 */
async function playRandomly(game: GameSlug, today: string, random: () => number) {
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const players = await Promise.all(
    Array.from({ length: 6 }, async () => {
      const path = pick(playPathsOn(today)[game]);
      return { player: await newPlayer(), saves: path.slice(0, 1 + Math.floor(random() * path.length)) };
    }),
  );
  const results: string[] = [];
  while (players.some(({ saves }) => saves.length > 0)) {
    const round = Array.from({ length: 3 }, () => {
      const playing = players.filter(({ saves }) => saves.length > 0);
      if (playing.length === 0) return undefined;
      const { player, saves } = pick(playing);
      return { player, progress: random() < 0.2 ? saves[0] : saves.shift() };
    }).filter((save) => save !== undefined);
    // oxlint-disable-next-line no-await-in-loop -- each round's saves go together, then the next round's
    const responses = await Promise.all(
      round.map(({ player, progress }) => player.saveProgress(game, today, progress)),
    );
    // oxlint-disable-next-line no-await-in-loop
    results.push(...(await Promise.all(responses.map(saveResultOf))));
  }
  return results;
}

/** "saved", or why a save was refused ("conflict" when another save of the same play landed first). */
async function saveResultOf(response: Response): Promise<string> {
  if (response.status === 200) return "saved";
  const { error } = await response.json<{ error?: string }>();
  return `${response.status} ${error}`;
}

async function tallyVersionOf(puzzleId: string) {
  const row = await env.DB.prepare("SELECT tally_version FROM puzzle_stats WHERE puzzle_id = ?")
    .bind(puzzleId)
    .first<{ tally_version: number | null }>();
  return row?.tally_version ?? null;
}

/**
 * Each game's random plays make about a hundred saves and stats reads through the Worker, which took up to 5.3 s on a
 * busy CI runner against Vitest's default 5 s; four times the slowest seen leaves room without hiding a hang.
 */
const RANDOM_PLAYS_TIMEOUT_MS = 20_000;

describe("puzzle stats projection", () => {
  /** Saves that lost to another save of the same play, whose tally change the `changes()` gate must skip. */
  let conflicts = 0;

  it.each(games.map(({ slug }) => slug))(
    "keeps %s puzzle stats equal to recounting every play, over random play sequences",
    async (game) => {
      const today = daysFromToday(0);
      const puzzle = await publishFixturePuzzle(game, today);
      const statsOfPuzzle = async () => {
        const response = await requestAsPlayer(`/api/v1/games/${game}/puzzles/${today}/stats`);
        return (await response.json<{ stats: { players: number } }>()).stats;
      };
      await statsOfPuzzle(); // Starts the puzzle's tally from its (no) plays, as the first read of its stats does.

      for (const seed of [1, 2, 3]) {
        // oxlint-disable-next-line no-await-in-loop -- each sequence builds on the plays before it
        const results = await playRandomly(game, today, randomFrom(seed * 7919 + game.length));
        const refused = results.filter((result) => result !== "saved");
        expect(refused.filter((result) => result !== "409 conflict" && result !== "409 progress_rewound")).toEqual([]);
        conflicts += refused.filter((result) => result === "409 conflict").length;

        // oxlint-disable-next-line no-await-in-loop -- the saves kept a tally that is read as it is, not rebuilt
        expect(await tallyVersionOf(puzzle.id)).not.toBeNull();
        // oxlint-disable-next-line no-await-in-loop -- read the kept stats, then rebuild them from every play
        const kept = await statsOfPuzzle();
        // oxlint-disable-next-line no-await-in-loop
        await env.DB.prepare("DELETE FROM puzzle_stats WHERE puzzle_id = ?").bind(puzzle.id).run();
        // oxlint-disable-next-line no-await-in-loop
        const recounted = await statsOfPuzzle();

        expect(kept).toEqual(recounted);
        expect(kept.players).toBe(6 * seed);
      }
    },
    RANDOM_PLAYS_TIMEOUT_MS,
  );

  // Runs after the random plays above (a file's tests run in order), over every game's runs.
  it("had saves lose a race in the random plays, so the gate on the play write was tested", () => {
    expect(conflicts).toBeGreaterThan(0);
  });

  it("keeps a save that lands while the puzzle's tally is being rebuilt", async () => {
    const today = daysFromToday(0);
    const puzzle = await publishFixturePuzzle("word-guess", today);
    const [first, second] = [await newPlayer(), await newPlayer()];
    expect((await first.saveProgress("word-guess", today, { guesses: [fixtureAnswerOn(today)] })).status).toBe(200);
    const { plays, stats } = createServices(env);

    // The rebuild reads the stored tally (which the first save started), then the plays; the second save lands after.
    await createPuzzleStatsProjection(env.DB).tallyOf(puzzle, async () => {
      const playsBeforeTheSave = await plays.listByPuzzle(puzzle);
      expect((await second.saveProgress("word-guess", today, { guesses: ["slate"] })).status).toBe(200);
      return playsBeforeTheSave;
    });

    expect(await stats.forPuzzle(puzzle)).toMatchObject({ players: 2, completions: 1 });
  });
});
