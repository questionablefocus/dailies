import { beforeEach, describe, expect, it } from "vitest";

import { playerCookies, publishFixturePuzzle, requestAsPlayer } from "./support";

/** The newest puzzle outside the free week at the tests' noon UTC on 10 Mar 2027. */
const FIRST_LOCKED_DAY = "2027-03-03";

beforeEach(async () => {
  await publishFixturePuzzle("word-guess", FIRST_LOCKED_DAY);
});

describe("a player's time zone", () => {
  // At noon UTC a raw offset of −23:59 would make it 9 Mar, a day earlier than anywhere on Earth.
  const spoofedTimeZone = playerCookies({ timeZone: "-23:59" });

  it.each([
    `/api/v1/games/word-guess/puzzles/${FIRST_LOCKED_DAY}`,
    `/api/v1/games/word-guess/puzzles/${FIRST_LOCKED_DAY}/stats`,
    `/word-guess/${FIRST_LOCKED_DAY}`,
  ])("can't be spoofed to open a locked puzzle at %s", async (path) => {
    const response = await requestAsPlayer(path, spoofedTimeZone);

    expect(response.status).toBe(403);
  });

  it("is read from the old, unprefixed cookie until the browser has set the __Host- one", async () => {
    const onlyOldCookie = await requestAsPlayer("/api/v1/games", { dailies_tz: "Pacific/Kiritimati" });
    const bothCookies = await requestAsPlayer("/api/v1/games", {
      dailies_tz: "Pacific/Kiritimati",
      ...playerCookies(),
    });

    expect(await todayIn(onlyOldCookie)).toBe("2027-03-11");
    expect(await todayIn(bothCookies)).toBe("2027-03-10");
  });

  it("can't be spoofed through the old cookie either", async () => {
    const response = await requestAsPlayer(`/api/v1/games/word-guess/puzzles/${FIRST_LOCKED_DAY}`, {
      dailies_tz: "-23:59",
    });

    expect(response.status).toBe(403);
  });
});

async function todayIn(response: Response): Promise<string | undefined> {
  const { games } = await response.json<{ games: { today: { date: string } }[] }>();
  return games[0]?.today.date;
}
