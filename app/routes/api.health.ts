import { env } from "cloudflare:workers";

/** Liveness check: the commit the build came from and the deployed Worker version. */
export function loader() {
  return Response.json(
    {
      status: "ok",
      commit: import.meta.env.APP_COMMIT_SHA,
      version: { id: env.VERSION_METADATA.id, deployedAt: env.VERSION_METADATA.timestamp },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
