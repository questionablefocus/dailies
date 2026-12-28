import { beforeEach, describe, expect, it } from "vitest";

import type { GameSlug } from "../games/catalog";
import { daysFromToday, playerIdFrom, publishFixturePuzzle, requestAsPlayer } from "./support";

const today = () => daysFromToday(0);

interface PlayView {
  status: string;
  progress: unknown;
  outcome: unknown;
  onTheDay: boolean;
  finishedAt: string | null;
}

/** A player with their own identity cookie, who plays puzzles through the API. */
async function newPlayer() {
  const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;
  const cookies = { dailies_player: playerId, dailies_tz: "UTC" };
  return {
    loadPuzzle: (game: GameSlug, date: string) => requestAsPlayer(`/api/v1/games/${game}/puzzles/${date}`, cookies),
    saveProgress: (game: GameSlug, date: string, progress: unknown, localDate = today()) =>
      requestAsPlayer(`/api/v1/games/${game}/puzzles/${date}/play`, cookies, {
        method: "PUT",
        body: JSON.stringify({ progress, localDate }),
      }),
  };
}

async function playFrom(response: Response): Promise<PlayView> {
  expect(response.status).toBe(200);
  return (await response.json<{ play: PlayView }>()).play;
}

beforeEach(async () => {
  await Promise.all([
    publishFixturePuzzle("word-guess", today()),
    publishFixturePuzzle("anagram", today()),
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
    ["dropping a guess", "word-guess", { guesses: ["slate", "pious"] }, { guesses: ["slate"] }],
    ["changing a guess", "word-guess", { guesses: ["slate"] }, { guesses: ["pious"] }],
    ["reordering found words", "anagram", { foundWords: ["acre", "care"] }, { foundWords: ["care", "acre"] }],
  ] as const)("refuses to rewind progress: %s", async (_, game, earlier, later) => {
    const player = await newPlayer();
    await playFrom(await player.saveProgress(game, today(), earlier));

    const response = await player.saveProgress(game, today(), later);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "progress_rewound" });
    expect(await (await player.loadPuzzle(game, today())).json()).toMatchObject({ play: { progress: earlier } });
  });

  it("refuses to save progress on a locked or unpublished puzzle", async () => {
    const player = await newPlayer();

    expect((await player.saveProgress("word-guess", daysFromToday(-8), { guesses: [] })).status).toBe(403);
    expect((await player.saveProgress("anagram", daysFromToday(-1), { foundWords: [] })).status).toBe(404);
  });

  it("refuses a local date that is not today anywhere on Earth", async () => {
    const player = await newPlayer();

    const response = await player.saveProgress("word-guess", today(), { guesses: [] }, daysFromToday(-2));

    expect(response.status).toBe(400);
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

    const play = await playFrom(await player.saveProgress("word-guess", daysFromToday(-1), { guesses: ["crane"] }));

    expect(play.onTheDay).toBe(false);
  });

  it("is not set while a play has not yet qualified", async () => {
    const player = await newPlayer();

    const play = await playFrom(await player.saveProgress("anagram", today(), { foundWords: ["acre"] }));

    expect(play.onTheDay).toBe(false);
  });

  it("stays set once earned, even when the player carries on the next day", async () => {
    const player = await newPlayer();
    await player.saveProgress("anagram", today(), { foundWords: ["acre", "care"] });

    const nextDay = daysFromToday(1);
    const play = await playFrom(
      await player.saveProgress("anagram", today(), { foundWords: ["acre", "care", "crane"] }, nextDay),
    );

    expect(play).toMatchObject({ onTheDay: true, outcome: { words: 3 } });
  });
});
