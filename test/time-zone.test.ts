import { beforeEach, describe, expect, it, vi } from "vitest";

import { playerCookies, publishFixturePuzzle, requestAsPlayer } from "./support";

/**
 * At 05:00 UTC on 10 Mar 2027 no zone on Earth has reached 11 Mar (it's 19:00 on 10 Mar at UTC+14, and still 9 Mar
 * west of UTC−5), so 11 Mar's puzzle isn't out yet. A raw offset of +23:59 would make it 11 Mar.
 */
const BEFORE_ANYWHERE_REACHES_11_MAR = new Date("2027-03-10T05:00:00Z");
const NOT_OUT_YET = "2027-03-11";

describe("a player's time zone, spoofed", () => {
  beforeEach(async () => {
    vi.setSystemTime(BEFORE_ANYWHERE_REACHES_11_MAR);
    await publishFixturePuzzle("word-guess", NOT_OUT_YET);
  });

  it.each([
    `/api/v1/games/word-guess/puzzles/${NOT_OUT_YET}`,
    `/api/v1/games/word-guess/puzzles/${NOT_OUT_YET}/stats`,
    `/word-guess/${NOT_OUT_YET}`,
  ])("can't open a puzzle before its day at %s", async (path) => {
    const response = await requestAsPlayer(path, playerCookies({ timeZone: "+23:59" }));

    expect(response.status).toBe(404);
  });

  it("can't open a puzzle before its day through Cloudflare's zone either", async () => {
    const response = await requestAsPlayer(
      `/api/v1/games/word-guess/puzzles/${NOT_OUT_YET}`,
      {},
      { cf: { timezone: "+23:59" } },
    );

    expect(response.status).toBe(404);
  });

  it("can't open a puzzle before its day through the old cookie either", async () => {
    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${NOT_OUT_YET}`, {
      dailies_tz: "+23:59",
    });

    expect(response.status).toBe(404);
  });
});

describe("a player's time zone", () => {
  it("is read from the old, unprefixed cookie until the browser has set the __Host- one", async () => {
    const onlyOldCookie = await requestAsPlayer("/api/v1/games", { dailies_tz: "Pacific/Kiritimati" });
    const bothCookies = await requestAsPlayer("/api/v1/games", {
      dailies_tz: "Pacific/Kiritimati",
      ...playerCookies(),
    });

    expect(await todayIn(onlyOldCookie)).toBe("2027-03-11");
    expect(await todayIn(bothCookies)).toBe("2027-03-10");
  });

  it("on a first visit, before the browser has set its cookie, is the zone Cloudflare places the visitor in", async () => {
    const aheadOfUtc = await requestAsPlayer("/api/v1/games", {}, { cf: { timezone: "Pacific/Kiritimati" } });
    const behindUtc = await requestAsPlayer("/api/v1/games", {}, { cf: { timezone: "Pacific/Pago_Pago" } });
    const withCookie = await requestAsPlayer("/api/v1/games", playerCookies(), {
      cf: { timezone: "Pacific/Kiritimati" },
    });

    expect(await todayIn(aheadOfUtc)).toBe("2027-03-11");
    expect(await todayIn(behindUtc)).toBe("2027-03-10");
    expect(await todayIn(withCookie)).toBe("2027-03-10");
  });

  it("opens a shared link for a visitor's today on their first visit, a day ahead of UTC", async () => {
    await publishFixturePuzzle("word-guess", "2027-03-11");

    const response = await requestAsPlayer("/word-guess/2027-03-11", {}, { cf: { timezone: "Pacific/Kiritimati" } });

    expect(response.status).toBe(200);
  });
});

async function todayIn(response: Response): Promise<string | undefined> {
  const { games } = await response.json<{ games: { today: { date: string } }[] }>();
  return games[0]?.today.date;
}
