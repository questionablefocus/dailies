import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { type GameSlug, games } from "../games/catalog";
import { restart, strike, STRUCK_CELLS, threeMistakes } from "../games/sum-strike/test-puzzles";
import { createServices } from "../server/services";
import {
  daysFromToday,
  fixtureAnagramPuzzleOn,
  fixtureAnswerOn,
  fixtureGoalWordsOn,
  fixtureTargetPuzzleOn,
  newPlayer,
  publishFixturePuzzle,
  solvingSudokuMovesOn,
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
  const statuses: number[] = [];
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
    statuses.push(...responses.map((response) => response.status));
  }
  return statuses;
}

async function tallyVersionOf(puzzleId: string) {
  const row = await env.DB.prepare("SELECT tally_version FROM puzzle_stats WHERE puzzle_id = ?")
    .bind(puzzleId)
    .first<{ tally_version: number | null }>();
  return row?.tally_version ?? null;
}

describe("puzzle stats projection", () => {
  it.each(games.map(({ slug }) => slug))(
    "keeps %s puzzle stats equal to recounting every play, over random play sequences",
    async (game) => {
      const today = daysFromToday(0);
      const puzzle = await publishFixturePuzzle(game, today);
      const { stats } = createServices(env);
      await stats.forPuzzle(puzzle); // Starts the puzzle's tally from its (no) plays, as the first read of its stats does.

      for (const seed of [1, 2, 3]) {
        // oxlint-disable-next-line no-await-in-loop -- each sequence builds on the plays before it
        const statuses = await playRandomly(game, today, randomFrom(seed * 7919 + game.length));
        expect(statuses.filter((status) => status !== 200 && status !== 409)).toEqual([]);

        // oxlint-disable-next-line no-await-in-loop -- the saves kept a tally that is read as it is, not rebuilt
        expect(await tallyVersionOf(puzzle.id)).not.toBeNull();
        // oxlint-disable-next-line no-await-in-loop -- read the kept stats, then rebuild them from every play
        const kept = await stats.forPuzzle(puzzle);
        // oxlint-disable-next-line no-await-in-loop
        await env.DB.prepare("DELETE FROM puzzle_stats WHERE puzzle_id = ?").bind(puzzle.id).run();
        // oxlint-disable-next-line no-await-in-loop
        const recounted = await stats.forPuzzle(puzzle);

        expect(kept).toEqual(recounted);
        expect(kept.players).toBe(6 * seed);
      }
    },
  );
});
