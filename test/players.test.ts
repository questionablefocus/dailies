import { describe, expect, it } from "vitest";

import { playerCookies, playerIdFrom, requestAsPlayer } from "./support";

describe("anonymous players", () => {
  it("a new visitor gets a long-lived, HttpOnly player cookie", async () => {
    const response = await requestAsPlayer("/api/v1/games");

    const cookie = response.headers.get("set-cookie") ?? "";
    expect(playerIdFrom(response)).toMatch(/^[0-9A-Z]{26}$/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain(`Max-Age=${400 * 24 * 60 * 60}`);
  });

  it("a returning player keeps their identity and is not sent a new cookie the same day", async () => {
    const playerId = playerIdFrom(await requestAsPlayer("/api/v1/games"))!;

    const response = await requestAsPlayer("/api/v1/games", playerCookies({ playerId }));

    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("a visitor with an unknown or forged player cookie becomes a new player", async () => {
    const forged = await requestAsPlayer("/api/v1/games", playerCookies({ playerId: "not-a-player" }));
    const unknown = await requestAsPlayer("/api/v1/games", playerCookies({ playerId: "01JGZZZZZZZZZZZZZZZZZZZZZZ" }));

    expect(playerIdFrom(forged)).toMatch(/^[0-9A-Z]{26}$/);
    expect(playerIdFrom(unknown)).not.toBe("01JGZZZZZZZZZZZZZZZZZZZZZZ");
  });
});
