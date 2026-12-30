// oxlint-disable-next-line import/no-unassigned-import -- augmenting vitest's types needs it imported
import "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    /** The fake auth service's origin and the secret it has for Dailies, from test/fake-issuer-setup.ts. */
    fakeIssuer: { url: string; clientSecret: string };
  }
}
