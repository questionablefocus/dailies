import { expect, type Page } from "@playwright/test";

/** An email no other test signs in with, so tests running side by side each have their own account. */
export function newEmail(): string {
  return `player-${crypto.randomUUID()}@example.com`;
}

/**
 * Makes the page's sign-ins, from now on, sign in as `email`: the fake auth service signs in whoever the authorize
 * request's `login_hint` names, so this adds it to Dailies' redirect there. (Playwright only routes the first URL of a
 * redirect chain, so the fake's own `/authorize` can't be routed.)
 */
export async function signInsWillBeAs(page: Page, email: string): Promise<void> {
  await page.route(/\/auth\/sign-in/, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const location = new URL(response.headers()["location"] ?? "");
    location.searchParams.set("login_hint", email);
    await route.fulfill({ response, headers: { ...response.headers(), location: location.href } });
  });
}

/** Opens `from` and signs in as `email` with the header's "Sign in" link, coming back to `from`. */
export async function signInFromTheHeader(page: Page, email: string, { from = "/" } = {}): Promise<void> {
  await signInsWillBeAs(page, email);
  await page.goto(from);
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(accountMenu(page, email)).toBeVisible();
}

/** The header's account menu, once someone is signed in. */
export function accountMenu(page: Page, name: string) {
  return page.getByLabel(`Account: ${name}`);
}

/** Opens the account menu and presses one of its sign-out buttons. */
export async function signOut(page: Page, name: string, button: "Sign out" | "Sign out of all apps" = "Sign out") {
  await accountMenu(page, name).click();
  await page.getByRole("button", { name: button, exact: true }).click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
}
