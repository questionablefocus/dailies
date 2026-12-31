/**
 * Refuses to deploy a build whose sign-in isn't production's: run between `pnpm build` and `wrangler deploy`. An
 * end-to-end build (vite.config.ts, with E2E_AUTH_ISSUER set) points at the fake auth service and carries its client
 * secret as a var, which would replace the real secret.
 *
 *   node scripts/check-production-build.ts
 */
import { readFileSync } from "node:fs";

const BUILT_CONFIG_PATH = "build/server/wrangler.json";
const PRODUCTION_AUTH_ISSUER = "https://auth.questionablefocus.com";

interface BuiltConfig {
  vars?: Record<string, unknown>;
  secrets?: { required?: string[] };
  previews?: { vars?: Record<string, unknown> };
}

function signInProblems(config: BuiltConfig): string[] {
  const problems: string[] = [];
  if (config.vars?.AUTH_ISSUER !== PRODUCTION_AUTH_ISSUER) {
    problems.push(`AUTH_ISSUER is ${JSON.stringify(config.vars?.AUTH_ISSUER)}, not ${PRODUCTION_AUTH_ISSUER}`);
  }
  if (config.vars && "DAILIES_CLIENT_SECRET" in config.vars) problems.push("DAILIES_CLIENT_SECRET is a var");
  if (!config.secrets?.required?.includes("DAILIES_CLIENT_SECRET")) {
    problems.push("DAILIES_CLIENT_SECRET isn't a required secret");
  }
  if (config.previews?.vars?.AUTH_ISSUER !== "") problems.push("previews have an AUTH_ISSUER, so they could sign in");
  return problems;
}

const problems = signInProblems(JSON.parse(readFileSync(BUILT_CONFIG_PATH, "utf8")) as BuiltConfig);
if (problems.length > 0) {
  console.error(`Not deploying ${BUILT_CONFIG_PATH}: ${problems.join("; ")}. Build without E2E_AUTH_ISSUER.`);
  process.exit(1);
}
