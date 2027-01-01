import { expect, type Browser } from "@playwright/test";

export const phone = { width: 360, height: 640 };
export const laptop = { width: 1366, height: 768 };

type Account = { email: string; password: string };

/** A separate browser for one person, opened on the home page or logged in. */
export async function open(browser: Browser, viewport: typeof phone, account?: Account) {
  const page = await (await browser.newContext({ viewport })).newPage();
  if (!account) {
    await page.goto("/");
    return page;
  }
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  return page;
}
