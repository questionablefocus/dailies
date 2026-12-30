interface ImportMetaEnv {
  /** Git commit the app was built from, injected by Vite at build time. */
  readonly APP_COMMIT_SHA: string;
}

declare namespace Cloudflare {
  interface Env {
    /**
     * The auth service's origin, such as `https://auth.questionablefocus.com`. Unset until signing in goes live, so
     * production shows no sign-in (PLAN.md has the go-live steps).
     */
    AUTH_ISSUER?: string;
    /** The client secret shared with the auth service, a Worker secret. Unset until signing in goes live. */
    DAILIES_CLIENT_SECRET?: string;
  }
}
