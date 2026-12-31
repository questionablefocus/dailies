import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PLAYER_COOKIE_CUTOVER } from "../server/players/legacy-cookies";
import { PLAYER_COOKIE } from "../server/players/player-cookie";
import { newPlayer, playerCookies, playerIdFrom, publishFixturePuzzle, requestAsPlayer } from "./support";

/** Worker tests run on 10 Mar 2027; Guesswork's first puzzle (28 Dec 2026) is before PLAYER_COOKIE_CUTOVER. */
const TODAY = "2027-03-10";
const PRE_CUTOVER_DAY = "2026-12-28";
const oneGuess = { guesses: ["slate"] };
const oneWord = { foundWords: ["acre"] };

async function storedPlayerIds(): Promise<string[]> {
  const { results } = await env.DB.prepare("SELECT id FROM players ORDER BY id").all<{ id: string }>();
  return results.map((row) => row.id);
}

/** A player who has saved a play of today's Guesswork, so they are stored. */
async function savedPlayer() {
  const player = await newPlayer();
  const response = await player.saveProgress("word-guess", TODAY, oneGuess);
  if (response.status !== 200) throw new Error(`Could not save: HTTP ${response.status}`);
  return player;
}

/** The cookies of a browser that still has the old, unprefixed player cookie, and maybe a __Host- one too. */
function withOldCookie(playerId: string, newCookiePlayerId?: string): Record<string, string> {
  return { ...playerCookies({ playerId: newCookiePlayerId }), dailies_player: playerId };
}

const BEFORE_THE_CUTOVER = new Date(Date.parse(PLAYER_COOKIE_CUTOVER) - 86_400_000).toISOString();

/** A player stored before the cookie took the __Host- prefix, as every cookieless visit (crawlers too) was. */
async function storedBeforeTheCutover() {
  const player = await newPlayer();
  await env.DB.prepare("INSERT INTO players (id, created_at, last_seen_at) VALUES (?1, ?2, ?2)")
    .bind(player.playerId, BEFORE_THE_CUTOVER)
    .run();
  return player;
}

/** A player stored before the cutover whose first play, of today's Guesswork, came after it. */
async function firstPlayedAfterTheCutover() {
  const player = await storedBeforeTheCutover();
  await player.saveProgress("word-guess", TODAY, oneGuess);
  return player;
}

/** A player who saved a Guesswork play via HTTP before the cookie took the __Host- prefix. */
async function playerFromBeforeTheCutover() {
  const now = new Date();
  vi.setSystemTime(new Date(`${PRE_CUTOVER_DAY}T12:00:00Z`));
  try {
    const player = await newPlayer();
    const response = await player.saveProgress("word-guess", PRE_CUTOVER_DAY, oneGuess, PRE_CUTOVER_DAY);
    if (response.status !== 200) throw new Error(`Could not save pre-cutover play: HTTP ${response.status}`);
    return player;
  } finally {
    vi.setSystemTime(now);
  }
}

const oldCookieExpiry = expect.stringMatching(/^dailies_player=;.*Max-Age=0/);

async function playProgressOf(response: Response): Promise<unknown> {
  return (await response.json<{ play: { progress: unknown } | null }>()).play?.progress;
}

beforeEach(async () => {
  await Promise.all([
    publishFixturePuzzle("word-guess", PRE_CUTOVER_DAY),
    publishFixturePuzzle("word-guess", TODAY),
    publishFixturePuzzle("anagram", TODAY),
  ]);
});

describe("a new visitor", () => {
  it.each([
    "/",
    "/word-guess",
    `/anagram/${TODAY}`,
    "/stats",
    "/api/v1/games",
    "/api/v1/me/stats",
    `/api/v1/games/word-guess/puzzles/${TODAY}`,
    `/api/v1/games/word-guess/puzzles/${TODAY}/stats`,
  ])("is given an identity cookie at %s, but isn't stored until they save", async (path) => {
    const response = await requestAsPlayer(path);

    expect(response.status).toBe(200);
    expect(playerIdFrom(response)).toMatch(/^[0-9A-Z]{26}$/);
    expect(await storedPlayerIds()).toEqual([]);
  });

  it("gets a long-lived, HttpOnly, host-only identity cookie", async () => {
    const response = await requestAsPlayer("/api/v1/games");

    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(new RegExp(`^${PLAYER_COOKIE}=[0-9A-Z]{26};`));
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain(`Max-Age=${400 * 24 * 60 * 60}`);
    expect(cookie).not.toContain("Domain");
  });

  it("is stored under the identity from their first visit when they first save, and finds their progress after", async () => {
    const player = await newPlayer();

    expect((await player.saveProgress("word-guess", TODAY, oneGuess)).status).toBe(200);

    expect(await playProgressOf(await player.loadPuzzle("word-guess", TODAY))).toEqual(oneGuess);
  });

  it("becomes one player with both plays when their first two saves arrive together", async () => {
    const player = await newPlayer();

    const saves = await Promise.all([
      player.saveProgress("word-guess", TODAY, oneGuess),
      player.saveProgress("anagram", TODAY, oneWord),
    ]);

    expect(saves.map((save) => save.status)).toEqual([200, 200]);
    const { games } = await (
      await player.request("/api/v1/games")
    ).json<{
      games: { slug: string; today: { puzzle: { play: unknown } | null } }[];
    }>();
    const playBySlug = Object.fromEntries(games.map((game) => [game.slug, game.today.puzzle?.play]));
    expect(playBySlug["word-guess"]).toBeDefined();
    expect(playBySlug.anagram).toBeDefined();
  });

  // Renaming the table inside try/finally is the only way to inject a D1 write failure on `players` through the built Worker.
  it("keeps no play when storing the player fails", async () => {
    const player = await newPlayer();
    await env.DB.exec("ALTER TABLE players RENAME TO players_unavailable");
    try {
      const response = await player.saveProgress("word-guess", TODAY, oneGuess);

      expect(response.status).toBe(500);
    } finally {
      await env.DB.exec("ALTER TABLE players_unavailable RENAME TO players");
    }
    expect(await playProgressOf(await player.loadPuzzle("word-guess", TODAY))).toBeUndefined();
  });

  it("is not stored when a save is invalid, empty, or refused", async () => {
    const player = await newPlayer();

    expect((await player.saveProgress("word-guess", TODAY, { guesses: [] })).status).toBe(422);
    expect((await player.saveProgress("word-guess", TODAY, { guesses: ["xyzzy"] })).status).toBe(422);
    expect((await player.saveProgress("word-guess", "2027-03-01", oneGuess)).status).toBe(404);
    expect(await storedPlayerIds()).toEqual([]);
  });

  it("with a malformed identity cookie is given a new identity", async () => {
    const response = await requestAsPlayer("/api/v1/games", playerCookies({ playerId: "not-a-player" }));

    expect(playerIdFrom(response)).toMatch(/^[0-9A-Z]{26}$/);
  });
});

describe("a returning player", () => {
  it("isn't sent their cookie again while looking around", async () => {
    const player = await savedPlayer();

    const responses = await Promise.all(["/", "/api/v1/games"].map((path) => player.request(path)));

    expect(responses.map((response) => response.headers.get("set-cookie"))).toEqual([null, null]);
  });

  it("has their cookie reissued on every save, so it never runs out while they play", async () => {
    const player = await newPlayer();

    const first = await player.saveProgress("word-guess", TODAY, oneGuess);
    const second = await player.saveProgress("word-guess", TODAY, { guesses: ["slate", "pious"] });

    expect([playerIdFrom(first), playerIdFrom(second)]).toEqual([player.playerId, player.playerId]);
  });

  it("is noted as seen on the first save of each day, not on every save", async () => {
    const player = await savedPlayer();
    const firstSeen = await lastSeenAt(player.playerId);

    vi.setSystemTime(new Date(Date.now() + 60 * 60_000));
    await player.saveProgress("word-guess", TODAY, { guesses: ["slate", "pious"] });
    const laterThatDay = await lastSeenAt(player.playerId);
    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60_000));
    await player.saveProgress("word-guess", TODAY, { guesses: ["slate", "pious", "chunk"] });
    const nextDay = await lastSeenAt(player.playerId);

    expect(laterThatDay).toBe(firstSeen);
    expect(nextDay?.slice(0, 10)).toBe("2027-03-11");
  });
});

async function lastSeenAt(playerId: string): Promise<string | undefined> {
  const row = await env.DB.prepare("SELECT last_seen_at FROM players WHERE id = ?")
    .bind(playerId)
    .first<{ last_seen_at: string }>();
  return row?.last_seen_at;
}

describe("a player from before the identity cookie took the __Host- prefix", () => {
  it.each(["/", `/api/v1/games/word-guess/puzzles/${PRE_CUTOVER_DAY}`])(
    "keeps their identity at %s: it's reissued under the new name and the old cookie expires",
    async (path) => {
      const player = await playerFromBeforeTheCutover();

      const response = await requestAsPlayer(path, withOldCookie(player.playerId));

      expect(response.status).toBe(200);
      const cookies = response.headers.getSetCookie();
      expect(cookies).toContainEqual(expect.stringMatching(new RegExp(`^${PLAYER_COOKIE}=${player.playerId};`)));
      expect(cookies).toContainEqual(oldCookieExpiry);
    },
  );

  it("sees their saved play through the old cookie", async () => {
    const player = await playerFromBeforeTheCutover();

    const response = await requestAsPlayer(
      `/api/v1/games/word-guess/puzzles/${PRE_CUTOVER_DAY}`,
      withOldCookie(player.playerId),
    );

    expect(await playProgressOf(response)).toEqual(oneGuess);
  });

  it("is recognised by the old cookie when the new one names nobody stored", async () => {
    const player = await playerFromBeforeTheCutover();
    const lookedAroundAfterTheSwitch = await newPlayer();

    const response = await requestAsPlayer(
      `/api/v1/games/word-guess/puzzles/${PRE_CUTOVER_DAY}`,
      withOldCookie(player.playerId, lookedAroundAfterTheSwitch.playerId),
    );

    expect(await playProgressOf(response)).toEqual(oneGuess);
    expect(playerIdFrom(response)).toBe(player.playerId);
    expect(response.headers.getSetCookie()).toContainEqual(oldCookieExpiry);
  });

  it("keeps a new cookie that names a stored player, and the old cookie still expires", async () => {
    const oldIdentity = await playerFromBeforeTheCutover();
    const newIdentity = await savedPlayer();

    const response = await requestAsPlayer("/api/v1/games", withOldCookie(oldIdentity.playerId, newIdentity.playerId));

    expect(response.headers.getSetCookie()).toEqual([oldCookieExpiry]);
  });
});

describe("an old, unprefixed player cookie that may have been planted", () => {
  it.each([
    ["a player stored before the switch who never played", async () => (await storedBeforeTheCutover()).playerId],
    [
      "a player stored before the switch whose first play came after it",
      async () => (await firstPlayedAfterTheCutover()).playerId,
    ],
    ["a player stored after the switch", async () => (await savedPlayer()).playerId],
    ["nobody stored", async () => "01JGZZZZZZZZZZZZZZZZZZZZZZ"],
  ])("is ignored when it names %s: a fresh identity is issued and the old cookie expires", async (_, playerIdInIt) => {
    const tossedPlayerId = await playerIdInIt();

    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${TODAY}`, withOldCookie(tossedPlayerId));

    expect(playerIdFrom(response)).toMatch(/^[0-9A-Z]{26}$/);
    expect(playerIdFrom(response)).not.toBe(tossedPlayerId);
    expect(response.headers.getSetCookie()).toContainEqual(oldCookieExpiry);
    expect(await playProgressOf(response)).toBeUndefined();
  });
});
