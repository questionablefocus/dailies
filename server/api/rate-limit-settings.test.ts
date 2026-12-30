import { describe, expect, it } from "vitest";

import wranglerText from "../../wrangler.jsonc?raw";
import { RATE_LIMITS } from "./rate-limit-settings";

/** `wrangler.jsonc` as JSON: its comments are whole lines, and its lists and objects may end with a comma. */
function wranglerConfig(): { ratelimits: { name: string; simple: { limit: number; period: number } }[] } {
  return JSON.parse(wranglerText.replace(/^\s*\/\/.*$/gm, "").replace(/,(\s*[}\]])/g, "$1"));
}

describe("the rate limits the code and tests use", () => {
  it("are the ones wrangler.jsonc gives the Rate Limiting bindings", () => {
    const configured = Object.fromEntries(
      wranglerConfig().ratelimits.map(({ name, simple }) => [
        name,
        { limit: simple.limit, periodSeconds: simple.period },
      ]),
    );

    expect(configured).toEqual(RATE_LIMITS);
  });
});
