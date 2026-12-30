import { exports } from "cloudflare:workers";
import { vi } from "vitest";

import { TIME_ZONE_COOKIE } from "../server/players/local-date";
import { newClientAddress } from "./support";

const APP_ORIGIN = "https://dailies.test";

/** The session cookie the auth client sets, spelled out so a rename fails the tests. */
export const SESSION_COOKIE = "__Host-dailies_session";

/** Past the 15 minutes a session is trusted for before the auth client checks it with the auth service. */
const PAST_THE_SESSION_CHECK_MS = 16 * 60 * 1000;

/**
 * A browser on its own device: it keeps Dailies' cookies and the fake auth service's apart, as a browser does, and
 * follows sign-in through the fake auth service. Signing in checks ID tokens against the clock, so tests that sign in
 * run on the real time (`onTheRealClock`).
 */
export class Browser {
  readonly #appCookies = new Map<string, string>();
  readonly #issuerCookies = new Map<string, string>();
  readonly #address = newClientAddress();

  constructor({ timeZone = "UTC" } = {}) {
    this.#appCookies.set(TIME_ZONE_COOKIE, timeZone);
  }

  /** Requests a path on Dailies with this browser's cookies, keeping any cookies the response sets. */
  async request(path: string, init: RequestInit & { headers?: Record<string, string> } = {}): Promise<Response> {
    const response = await exports.default.fetch(`${APP_ORIGIN}${path}`, {
      ...init,
      redirect: "manual",
      headers: { ...init.headers, cookie: cookieHeader(this.#appCookies), "CF-Connecting-IP": this.#address },
    });
    keepCookies(this.#appCookies, response);
    return response;
  }

  /** Fetches a page as this browser and returns its HTML. */
  async page(path: string): Promise<string> {
    return (await this.request(path)).text();
  }

  /** Signs in from the header's link on `returnTo`, as `email` (the fake's Test Person by default), and comes back. */
  async signIn({ email, returnTo = "/" }: { email?: string; returnTo?: string } = {}): Promise<Response> {
    const authorize = new URL(redirectFrom(await this.request(signInPath(returnTo))));
    if (email) authorize.searchParams.set("login_hint", email);
    const callback = new URL(redirectFrom(await this.visitTheAuthService(authorize.href)));
    return this.request(callback.pathname + callback.search);
  }

  /** Posts the account menu's sign-out form, with "Sign out of all apps" when `scope` says so. */
  signOut({ scope }: { scope?: string } = {}): Promise<Response> {
    const body = new URLSearchParams(scope ? { scope } : {});
    return this.request("/auth/sign-out", {
      method: "POST",
      body,
      headers: { "Sec-Fetch-Site": "same-origin", "Content-Type": "application/x-www-form-urlencoded" },
    });
  }

  /** Follows a link to the fake auth service with this browser's cookies there, without following its redirect. */
  async visitTheAuthService(url: string): Promise<Response> {
    const response = await fetch(url, { redirect: "manual", headers: { cookie: cookieHeader(this.#issuerCookies) } });
    keepCookies(this.#issuerCookies, response);
    return response;
  }

  /** The value of one of Dailies' cookies in this browser, if it has it. */
  cookie(name: string): string | undefined {
    return this.#appCookies.get(name);
  }

  /** Sets one of Dailies' cookies, as a browser holding an older or forged one would send it. */
  setCookie(name: string, value: string): void {
    this.#appCookies.set(name, value);
  }
}

/** The header's "Sign in" link on a page. */
export function signInPath(returnTo: string): string {
  return `/auth/sign-in?return_to=${encodeURIComponent(returnTo)}`;
}

/** Runs the test on the real time instead of the Worker tests' fixed day, as signing in needs. */
export function onTheRealClock(): void {
  vi.setSystemTime(vi.getRealSystemTime());
}

/** Moves the clock past the time a session is trusted, so the next request checks it with the auth service. */
export function pastTheSessionCheck(): void {
  vi.setSystemTime(Date.now() + PAST_THE_SESSION_CHECK_MS);
}

export function redirectFrom(response: Response): string {
  const location = response.headers.get("Location");
  if (response.status !== 302 || !location) throw new Error(`Expected a redirect, got HTTP ${response.status}`);
  return location;
}

function cookieHeader(cookies: Map<string, string>): string {
  return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
}

/** Keeps the cookies a response sets, and drops the ones it clears. */
function keepCookies(cookies: Map<string, string>, response: Response): void {
  for (const setCookie of response.headers.getSetCookie()) {
    const [pair = "", ...attributes] = setCookie.split(";");
    const separator = pair.indexOf("=");
    const name = pair.slice(0, separator).trim();
    const cleared = attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute));
    if (cleared) cookies.delete(name);
    else cookies.set(name, pair.slice(separator + 1).trim());
  }
}
