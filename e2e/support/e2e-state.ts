import { resolve } from "node:path";

/** Isolated Wrangler persistence directory for Playwright E2E runs, so developer `.wrangler/state` is never mutated. */
export const E2E_STATE_DIR = resolve(".wrangler/e2e/state");
