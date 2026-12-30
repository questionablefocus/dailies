interface ImportMetaEnv {
  /** Git commit the app was built from, injected by Vite at build time. */
  readonly APP_COMMIT_SHA: string;
}

declare namespace Cloudflare {
  interface Env {
    /**
     * The client secret shared with the auth service, a Worker secret. Unset until signing in goes live, when it joins
     * `secrets.required` and `wrangler types` declares it (PLAN.md §1.7).
     */
    DAILIES_CLIENT_SECRET?: string;
  }
}
