import { describe, expect, it } from "vitest";

import wranglerText from "../../wrangler.jsonc?raw";
import { RATE_LIMITS } from "./rate-limit-settings";

/** Strips `//` and `/* ... *\/` comments and trailing commas from JSONC, leaving string literals untouched. */
function parseJsonc(text: string): unknown {
  let stripped = "";
  let inString = false;
  for (let index = 0; index < text.length; index += 1) {
    const ch = text[index]!;
    const next = text[index + 1];
    if (inString) {
      stripped += ch;
      if (ch === "\\" && next !== undefined) {
        stripped += next;
        index += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      stripped += ch;
    } else if (ch === "/" && next === "/") {
      index += 2;
      while (index < text.length && text[index] !== "\n") index += 1;
      if (index < text.length) stripped += "\n";
    } else if (ch === "/" && next === "*") {
      index += 2;
      while (index + 1 < text.length && !(text[index] === "*" && text[index + 1] === "/")) index += 1;
      index += 1;
    } else {
      stripped += ch;
    }
  }
  return JSON.parse(stripped.replace(/,(\s*[}\]])/g, "$1"));
}

function wranglerConfig(): { ratelimits: { name: string; simple: { limit: number; period: number } }[] } {
  return parseJsonc(wranglerText) as { ratelimits: { name: string; simple: { limit: number; period: number } }[] };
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
