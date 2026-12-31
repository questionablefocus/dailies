import type { Page } from "@playwright/test";

import { FRIEND_CODE_PATTERN } from "../../server/social/friend-codes";
import { newEmail, signInFromTheHeader } from "./signing-in";

/** Signs in on `page` as a new account and starts Friends as `name`, returning their friend code. */
export async function startFriendsAs(page: Page, name: string): Promise<string> {
  await signInFromTheHeader(page, newEmail(), { from: "/friends" });
  await page.getByRole("textbox", { name: "Choose the name your friends see" }).fill(name);
  await page.getByRole("button", { name: "Get my friend code" }).click();
  const yourCode = page.getByRole("region", { name: "Your friend code" });
  return (await yourCode.getByText(FRIEND_CODE_PATTERN).textContent()) ?? "";
}
