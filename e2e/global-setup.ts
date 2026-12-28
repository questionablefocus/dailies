import { execFileSync } from "node:child_process";

/**
 * Gets the local D1 database ready before any test runs: migrations, then the generated daily puzzles. Runs here
 * rather than in the web server command, so a dev server reused on the test port gets them too.
 */
export default function prepareLocalDatabase() {
  execFileSync("pnpm", ["db:migrate:local"], { stdio: "inherit" });
  execFileSync("pnpm", ["db:seed:local"], { stdio: "inherit" });
}
