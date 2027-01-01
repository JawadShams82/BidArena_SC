import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { laptop, open, phone } from "./open";
import { createSampleAuction } from "./sample-auction";

// DESIGN.md sections 7 and 8, on every screen. Bidding screens are checked on their
// review pages, which show every state.
const sizes = {
  // A 1280 px window zoomed to 400%, which WCAG asks for.
  zoomed: { width: 320, height: 640 },
  phone,
  tablet: { width: 768, height: 1024 },
  laptop,
  projector: { width: 1920, height: 1080 },
};

// Movement would be measured half-way, with colours that nobody reads.
test.use({ contextOptions: { reducedMotion: "reduce" } });

/** Everything wrong with what is on screen now, in words. */
async function problems(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const layout = await page.evaluate(() => {
    const found: string[] = [];
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth > clientWidth)
      found.push(`scrolls sideways: ${scrollWidth} > ${clientWidth}`);
    for (const target of document.querySelectorAll("a, button, input, select, summary")) {
      // A tick box is pressed through its label.
      const box = (target.closest("label") ?? target).getBoundingClientRect();
      if (!target.checkVisibility() || box.width === 0) continue;
      if (Math.round(box.width) < 44 || Math.round(box.height) < 44)
        found.push(
          `small target: ${target.textContent || target.tagName} ${Math.round(box.width)}x${Math.round(box.height)}`,
        );
    }
    return found;
  });
  return [
    ...violations.map(
      ({ id, impact, nodes }) => `${id} (${impact}): ${nodes[0].html.slice(0, 150)}`,
    ),
    ...layout,
  ].map((problem) => `${where}: ${problem}`);
}

/** Presses Tab through the whole page. Focus must always be easy to see. */
async function keyboardProblems(page: Page, where: string) {
  await page.evaluate(() => {
    // Makes Tab start at the top again, instead of after the last thing it reached.
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute("tabindex");
    window.scrollTo(0, 0);
  });
  const found: string[] = [];
  const seen = new Set<string>();
  for (let presses = 0; presses < 150; presses++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const all = [...document.querySelectorAll("*")];
      const { left, top, width, height } = element.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const onTop = document.elementFromPoint(x, y);
      return {
        key: String(all.indexOf(element)),
        name: element.textContent || element.tagName,
        outline: getComputedStyle(element).outline,
        visible: Boolean(onTop && (element.contains(onTop) || onTop.contains(element))),
      };
    });
    if (!stop || seen.has(stop.key)) break;
    seen.add(stop.key);
    if (!/solid/.test(stop.outline) || !/2px/.test(stop.outline))
      found.push(`${where}: no focus outline: ${stop.name}`);
    if (!stop.visible) found.push(`${where}: focus is hidden: ${stop.name}`);
  }
  expect(seen.size, `${where}: Tab reaches something`).toBeGreaterThan(0);
  return found;
}

for (const screen of ["live-room", "manager-room", "control-room"])
  test(`${screen}: every state at every size`, async ({ page }) => {
    await page.goto(`/design/${screen}`, { waitUntil: "networkidle" });
    const picker = page.getByLabel("State to show");
    const states = await picker.getByRole("option").allTextContents();
    expect(states.length).toBeGreaterThan(5);

    const found: string[] = [];
    for (const [size, viewport] of Object.entries(sizes)) {
      await page.setViewportSize(viewport);
      for (const state of states) {
        await picker.selectOption(state);
        found.push(...(await problems(page, `${state}, ${size}`)));
      }
      await page.getByLabel("Connection lost").check();
      found.push(...(await problems(page, `Connection lost, ${size}`)));
      await page.getByLabel("Connection lost").uncheck();
      await picker.selectOption(states.find((state) => /^(Bidding|Can bid)$/.test(state))!);
      found.push(...(await keyboardProblems(page, `Tab key, ${size}`)));
    }
    expect(found).toEqual([]);
  });

test("the other screens at every size", async ({ browser }) => {
  const sample = await createSampleAuction();
  const visitor = await open(browser, phone);
  const admin = await open(browser, phone, sample.admin);
  const manager = await open(browser, phone, sample.managerA);
  const auction = `/admin/auctions/${sample.auctionId}`;

  const found: string[] = [];
  for (const [page, path] of [
    [visitor, "/"],
    [visitor, "/login"],
    [visitor, "/no-such-page"],
    [manager, "/team"],
    [admin, "/admin"],
    [admin, "/admin/auctions/new"],
    [admin, `${auction}/setup`],
    [admin, `${auction}/control`],
  ] as const) {
    await page.goto(path, { waitUntil: "networkidle" });
    // Open every "Edit" and "Reset password", to check what is inside too.
    await page.evaluate(() => {
      for (const details of document.querySelectorAll("details")) details.open = true;
    });
    for (const [size, viewport] of Object.entries(sizes)) {
      await page.setViewportSize(viewport);
      found.push(...(await problems(page, `${path}, ${size}`)));
      // The home page has nothing to press while no auction is live.
      if (path !== "/")
        found.push(...(await keyboardProblems(page, `${path}, Tab key, ${size}`)));
    }
  }
  expect(found).toEqual([]);
});

test("a list of 222 players is pasted, checked and added", async ({ browser }) => {
  const sample = await createSampleAuction();
  const admin = await open(browser, laptop, sample.admin);
  await admin.goto(`/admin/auctions/${sample.auctionId}/setup`, { waitUntil: "networkidle" });
  const rows = Array.from({ length: 222 }, (_, index) =>
    [index + 1, `Invented Player ${index + 1}`, "RM/LM", 500, "EEE", "Gold"].join("\t"),
  );
  await admin.getByText("Add many players from a spreadsheet").click();
  const box = admin.getByLabel("Rows copied from your spreadsheet");
  const found: string[] = [];
  const checkSizes = async (where: string) => {
    for (const [size, viewport] of Object.entries(sizes)) {
      await admin.setViewportSize(viewport);
      found.push(...(await problems(admin, `${where}, ${size}`)));
    }
  };

  await box.fill([...rows, rows[0]].join("\n"));
  await expect(admin.getByText("Row 223, Invented Player 1:")).toBeVisible();
  await checkSizes("a list with a problem");

  await box.fill(rows.join("\n"));
  await admin.getByRole("button", { name: "Add 222 players" }).click();
  await expect(admin.getByText("222 players added.")).toBeVisible();
  await expect(admin.getByText("224 players", { exact: true })).toBeVisible();
  await checkSizes("a long list");

  await admin.goto(`/admin/auctions/${sample.auctionId}/control`);
  await expect(admin.getByRole("main")).toContainText("Ready to start?");
  expect(found).toEqual([]);
});
