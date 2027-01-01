import { expect, test, type Browser, type Page } from "@playwright/test";
import { createSampleAuction } from "./sample-auction";

const phone = { width: 360, height: 640 };
const laptop = { width: 1366, height: 768 };

type Account = { email: string; password: string };

/** A separate browser for one person, opened on the home page or logged in. */
async function open(browser: Browser, viewport: typeof phone, account?: Account) {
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

// One auction from Start to End. After each step all four screens must agree.
test("an admin, two managers and a spectator go through an auction", async ({
  browser,
}) => {
  const sample = await createSampleAuction();
  const admin = await open(browser, laptop, sample.admin);
  const managerA = await open(browser, phone, sample.managerA);
  const managerB = await open(browser, laptop, sample.managerB);
  const spectator = await open(browser, laptop);
  const everyone = { admin, managerA, managerB, spectator };

  const onAllScreens = (check: (page: Page, who: string) => Promise<void>) =>
    Promise.all(Object.entries(everyone).map(([who, page]) => check(page, who)));

  const everyoneSees = (text: string | RegExp) =>
    onAllScreens((page, who) =>
      expect(page.getByRole("main"), `${who}'s screen`).toContainText(text),
    );
  const everyoneSeesBid = (amount: string, team: string) =>
    onAllScreens((page, who) =>
      expect(
        page.getByRole("status").filter({ hasText: "Current bid" }),
        `the bid on ${who}'s screen`,
      ).toHaveText(`Current bid${amount}${team}`),
    );
  /** The row of one team, for example "9,300 pts" left and "1 of 2" players. */
  const everyoneSeesTeam = (team: string, left: string, squad: string) =>
    onAllScreens(async (page, who) => {
      const row = page
        .getByRole("region", { name: "Teams" })
        .getByRole("listitem")
        .filter({ has: page.getByRole("heading", { name: team }) });
      await expect(row, `${team} on ${who}'s screen`).toContainText(`Points left${left}`);
      await expect(row, `${team} on ${who}'s screen`).toContainText(`Squad${squad}`);
    });
  const press = (page: Page, name: string | RegExp) =>
    page.getByRole("button", { name, exact: true }).click();
  const isOff = (page: Page, name: string) =>
    expect(page.getByRole("button", { name, exact: true })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

  await test.step("before Start there is nothing to see", async () => {
    for (const page of [managerA, managerB, spectator])
      await expect(page.getByRole("main")).toContainText("No live auction");
  });

  await test.step("the admin starts the auction", async () => {
    await admin.goto(`/admin/auctions/${sample.auctionId}/control`, {
      waitUntil: "networkidle",
    });
    await press(admin, "Start auction");
    await expect(admin.getByRole("main")).toContainText("Waiting for the next player");
    await managerA.goto("/team", { waitUntil: "networkidle" });
    await managerB.goto("/team", { waitUntil: "networkidle" });
    await spectator.goto("/", { waitUntil: "networkidle" });
    await expect(spectator).toHaveURL(`/live/${sample.auctionId}`);
    // The phone shows one panel at a time, and the checks below read this one.
    await press(managerA, "Teams");

    await everyoneSees("Waiting for the next player");
    await everyoneSeesTeam("Team A", "10,000 pts", "0 of 2");
    await everyoneSeesTeam("Team B", "10,000 pts", "0 of 2");
  });

  await test.step("the admin offers a player", async () => {
    await press(admin, "Offer Sample Striker");
    await onAllScreens((page) =>
      expect(page.getByRole("heading", { name: "Sample Striker" })).toBeVisible(),
    );
    await everyoneSees("No bids yet");
  });

  await test.step("both managers bid", async () => {
    await press(managerA, "Bid 500 pts");
    await everyoneSeesBid("500 pts", "Team A");
    await isOff(managerA, "Bid 600 pts");
    await expect(managerA.getByRole("main")).toContainText("You're the highest bidder.");

    await press(managerB, "Bid 600 pts");
    await everyoneSeesBid("600 pts", "Team B");
    await isOff(managerB, "Bid 700 pts");
  });

  await test.step("the admin pauses and resumes", async () => {
    await press(admin, "Pause");
    await onAllScreens((page) =>
      expect(page.getByRole("timer")).toContainText("Paused"),
    );
    await isOff(managerA, "Bid 700 pts");
    await press(admin, "Resume");
    await onAllScreens((page) =>
      expect(page.getByRole("timer")).toContainText("Seconds left"),
    );
  });

  await test.step("the admin closes bidding and sells to Team B", async () => {
    await isOff(admin, "Sold");
    await press(admin, "Close bidding");
    await onAllScreens((page) =>
      expect(page.getByRole("timer")).toContainText("Bidding closed"),
    );
    await isOff(managerA, "Bid 700 pts");

    await press(admin, "Sold");
    await everyoneSees("Sample Striker to Team B");
    await everyoneSeesTeam("Team A", "10,000 pts", "0 of 2");
    await everyoneSeesTeam("Team B", "9,400 pts", "1 of 2");
  });

  await test.step("the admin undoes the sale", async () => {
    await press(admin, "Undo: Sold to Team B");
    await everyoneSees("Undone: Sold to Team B");
    await everyoneSeesBid("600 pts", "Team B");
    await everyoneSeesTeam("Team B", "10,000 pts", "0 of 2");
  });

  await test.step("bidding opens again and Team A wins the player", async () => {
    await press(admin, "Undo: Bidding closed early");
    await press(managerA, "Bid 700 pts");
    await everyoneSeesBid("700 pts", "Team A");
    await press(admin, "Close bidding");
    await press(admin, "Sold");
    await everyoneSees("Sample Striker to Team A");
    await everyoneSeesTeam("Team A", "9,300 pts", "1 of 2");
    await everyoneSeesTeam("Team B", "10,000 pts", "0 of 2");
  });

  await test.step("the winner sees the player in their own squad", async () => {
    await press(managerA, "Squad");
    await expect(managerA.getByRole("region", { name: "Your team" })).toContainText(
      "Sample Striker700 pts",
    );
    await press(managerA, "Teams");
  });

  await test.step("the admin ends the auction", async () => {
    await press(admin, "End auction");
    await admin.getByRole("alertdialog").getByRole("button", { name: "End auction" }).click();
    await everyoneSees("The auction has ended");
    await everyoneSeesTeam("Team A", "9,300 pts", "1 of 2");
  });

  await test.step("the spectator never had any controls", async () => {
    await expect(spectator.getByRole("button")).toHaveCount(0);
  });
});
