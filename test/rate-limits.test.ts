import { beforeEach, describe, expect, it } from "vitest";

import { circle, KEPT_CELLS, uncircle } from "../games/sum-strike/test-puzzles";
import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { randomClientNetwork } from "./random-client-network";
import {
  daysFromToday,
  newClientAddress,
  newPlayer,
  playerCookies,
  publishFixturePuzzle,
  requestAsPlayer,
} from "./support";

const {
  SAVES_PER_PLAYER,
  SAVES_PER_ADDRESS,
  FIRST_SAVES_PER_ADDRESS,
  PUZZLE_STATS_PER_PLAYER,
  PUZZLE_STATS_PER_ADDRESS,
} = RATE_LIMITS;

const today = () => daysFromToday(0);

beforeEach(async () => {
  await publishFixturePuzzle("sum-strike", today());
});

/** Sum Strike progress after `count` moves, each circling or uncircling one kept cell: every save moves the play on. */
function progressAfterMoves(count: number) {
  return {
    moves: Array.from({ length: count }, (_, index) =>
      index % 2 === 0 ? circle(KEPT_CELLS[0]!) : uncircle(KEPT_CELLS[0]!),
    ),
  };
}

/** A save of today's Sum Strike puzzle by the browser with `cookies` (a new visitor without them), from `address`. */
function saveFrom(address: string, moves: number, cookies = playerCookies()) {
  return requestAsPlayer(
    `/api/v1/games/sum-strike/puzzles/${today()}/play`,
    cookies,
    { method: "PUT", body: JSON.stringify({ progress: progressAfterMoves(moves), localDate: today() }) },
    address,
  );
}

/**
 * Makes requests one after another until one is refused with 429, giving up after `most`. Returns the statuses of the
 * requests let through and the refusal. The limits count requests in windows on the clock, so a burst that starts near
 * the end of a window gets more than the limit through before its first 429, but never twice the limit.
 */
async function requestUntilRefused(most: number, request: (attempt: number) => Promise<Response>) {
  const letThrough: number[] = [];
  for (let attempt = 1; attempt <= most; attempt++) {
    // oxlint-disable-next-line no-await-in-loop -- the limits are about requests one after another
    const response = await request(attempt);
    if (response.status === 429) return { letThrough, refusal: response };
    letThrough.push(response.status);
  }
  return { letThrough, refusal: undefined };
}

describe("rate limits on saving progress", () => {
  it("never get in the way of a player saving as often as a fast player does", async () => {
    const player = await newPlayer();

    const statuses: number[] = [];
    for (let move = 1; move <= SAVES_PER_PLAYER.limit; move++) {
      // oxlint-disable-next-line no-await-in-loop -- each save moves the play on from the one before
      statuses.push((await player.saveProgress("sum-strike", today(), progressAfterMoves(move))).status);
    }

    expect(statuses).toEqual(Array.from({ length: SAVES_PER_PLAYER.limit }, () => 200));
  });

  it("refuse a player saving faster than that with 429, a JSON error and when to try again, saving nothing", async () => {
    const player = await newPlayer();

    const { letThrough, refusal } = await requestUntilRefused(2 * SAVES_PER_PLAYER.limit + 1, (move) =>
      player.saveProgress("sum-strike", today(), progressAfterMoves(move)),
    );
    const reloaded = await (await player.loadPuzzle("sum-strike", today())).json<{ play: { progress: unknown } }>();

    expect(letThrough.length).toBeGreaterThanOrEqual(SAVES_PER_PLAYER.limit);
    expect(letThrough.every((status) => status === 200)).toBe(true);
    expect(refusal?.status).toBe(429);
    expect(refusal?.headers.get("Retry-After")).toBe(String(SAVES_PER_PLAYER.periodSeconds));
    expect(await refusal?.json()).toEqual({ error: "rate_limited" });
    expect(reloaded.play.progress).toEqual(progressAfterMoves(letThrough.length));
  });

  it("count each player on their own, so one player over the limit doesn't hold up another", async () => {
    const overTheLimit = await newPlayer();
    await requestUntilRefused(2 * SAVES_PER_PLAYER.limit + 1, (move) =>
      overTheLimit.saveProgress("sum-strike", today(), progressAfterMoves(move)),
    );
    const another = await newPlayer();

    const response = await another.saveProgress("sum-strike", today(), progressAfterMoves(1));

    expect(response.status).toBe(200);
  });

  it("let a classroom of players behind one address keep saving, up to the address's limit", async () => {
    const classroom = newClientAddress();
    // Enough players that none of them reaches their own limit before the address reaches its limit.
    const players = await Promise.all(Array.from({ length: 12 }, () => newPlayer()));
    await Promise.all(players.map((player) => player.saveProgress("sum-strike", today(), progressAfterMoves(1))));

    // Send concurrent per-player waves so 150+ saves complete well inside the 10 s rate-limit window.
    const letThrough: number[] = [];
    let refusal: Response | undefined;
    const maxWaves = Math.ceil((2 * SAVES_PER_ADDRESS.limit + 1) / players.length);
    for (let wave = 1; wave <= maxWaves && !refusal; wave++) {
      // oxlint-disable-next-line no-await-in-loop -- each wave advances every player by one move after the previous wave
      const responses = await Promise.all(
        players.map((player) => saveFrom(classroom, wave + 1, playerCookies({ playerId: player.playerId }))),
      );
      for (const response of responses) {
        if (response.status === 429) refusal ??= response;
        else letThrough.push(response.status);
      }
    }

    expect(letThrough.length).toBeGreaterThanOrEqual(SAVES_PER_ADDRESS.limit);
    expect(letThrough.every((status) => status === 200)).toBe(true);
    expect(refusal?.status).toBe(429);
    expect(refusal?.headers.get("Retry-After")).toBe(String(SAVES_PER_ADDRESS.periodSeconds));
  });
});

describe("rate limits on first saves, which store a new player", () => {
  it("count new players from one address, even with an identity cookie from looking around first", async () => {
    const address = newClientAddress();

    const { letThrough, refusal } = await requestUntilRefused(2 * FIRST_SAVES_PER_ADDRESS.limit + 1, async () => {
      const visitor = await newPlayer({ address });
      return visitor.saveProgress("sum-strike", today(), progressAfterMoves(1));
    });

    expect(letThrough.length).toBeGreaterThanOrEqual(FIRST_SAVES_PER_ADDRESS.limit);
    expect(letThrough.every((status) => status === 200)).toBe(true);
    expect(refusal?.headers.get("Retry-After")).toBe(String(FIRST_SAVES_PER_ADDRESS.periodSeconds));
  });

  it("count an IPv6 /64 as one address, so stepping through its addresses doesn't get round them", async () => {
    const network = randomClientNetwork();

    const { letThrough, refusal } = await requestUntilRefused(2 * FIRST_SAVES_PER_ADDRESS.limit + 1, (attempt) =>
      saveFrom(`${network}:0:0:0:${attempt.toString(16)}`, 1),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(FIRST_SAVES_PER_ADDRESS.limit);
    expect(refusal?.status).toBe(429);
  });

  it("don't burn the first-save budget on invalid, empty, or unpublished saves", async () => {
    const address = newClientAddress();
    for (let attempt = 0; attempt < FIRST_SAVES_PER_ADDRESS.limit + 5; attempt++) {
      // oxlint-disable-next-line no-await-in-loop -- sending rejected saves sequentially
      const bad = await requestAsPlayer(
        `/api/v1/games/sum-strike/puzzles/${today()}/play`,
        playerCookies(),
        { method: "PUT", body: JSON.stringify({ progress: { moves: [] }, localDate: today() }) },
        address,
      );
      expect(bad.status).toBe(422);
    }

    const validFirstSave = await saveFrom(address, 1);

    expect(validFirstSave.status).toBe(200);
  });

  it("don't hold up players who have saved before from the same address", async () => {
    const address = newClientAddress();
    const regular = await newPlayer();
    await regular.saveProgress("sum-strike", today(), progressAfterMoves(1));
    await requestUntilRefused(2 * FIRST_SAVES_PER_ADDRESS.limit + 1, () => saveFrom(address, 1));

    const response = await saveFrom(address, 2, playerCookies({ playerId: regular.playerId }));

    expect(response.status).toBe(200);
  });
});

describe("rate limits on puzzle stats", () => {
  it("let a player ask as often as the page does, and refuse one asking far more often", async () => {
    const player = await newPlayer();
    await player.saveProgress("sum-strike", today(), progressAfterMoves(1));

    const { letThrough, refusal } = await requestUntilRefused(2 * PUZZLE_STATS_PER_PLAYER.limit + 1, () =>
      player.puzzleStats("sum-strike", today()),
    );

    expect(letThrough.length).toBeGreaterThanOrEqual(PUZZLE_STATS_PER_PLAYER.limit);
    expect(letThrough.every((status) => status === 200)).toBe(true);
    expect(refusal?.status).toBe(429);
  });

  it("count multiple players behind one IPv6 /64 against the puzzle stats address limit", async () => {
    const network = randomClientNetwork();
    // Enough distinct players that none hits PUZZLE_STATS_PER_PLAYER before the /64 hits PUZZLE_STATS_PER_ADDRESS.
    const players = await Promise.all(
      Array.from({ length: 10 }, (_, index) => newPlayer({ address: `${network}:0:0:0:${(index + 1).toString(16)}` })),
    );

    const letThrough: number[] = [];
    let refusal: Response | undefined;
    const maxWaves = Math.ceil((2 * PUZZLE_STATS_PER_ADDRESS.limit + 1) / players.length);
    for (let wave = 1; wave <= maxWaves && !refusal; wave++) {
      // oxlint-disable-next-line no-await-in-loop -- waves of concurrent reads across distinct players on one /64
      const responses = await Promise.all(players.map((player) => player.puzzleStats("sum-strike", today())));
      for (const response of responses) {
        if (response.status === 429) refusal ??= response;
        else letThrough.push(response.status);
      }
    }

    expect(letThrough.length).toBeGreaterThanOrEqual(PUZZLE_STATS_PER_ADDRESS.limit);
    expect(letThrough.every((status) => status === 200)).toBe(true);
    expect(refusal?.status).toBe(429);
    expect(refusal?.headers.get("Retry-After")).toBe(String(PUZZLE_STATS_PER_ADDRESS.periodSeconds));
  });
});
