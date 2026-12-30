import { test as base } from "@playwright/test";

import { randomClientNetwork } from "../../test/random-client-network";

/**
 * Playwright's `test`, with each test playing from its own client address (a random IPv6 /64), as players on different
 * networks do. The server rate-limits per address (wrangler.jsonc), so without this the whole run, every test a new
 * player, would count as one address. Contexts a test makes itself take the test's `extraHTTPHeaders` too.
 */
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide) => {
    await provide({ ...extraHTTPHeaders, "CF-Connecting-IP": newClientAddress() });
  },
});

function newClientAddress(): string {
  return `${randomClientNetwork()}::1`;
}
