import type { Page } from "@playwright/test";
import { expect, expectAccessible, expectNoSidewaysScroll, test } from "./support";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const caption = (page: Page) => page.locator(".caption");
const papers = async (page: Page) => [
  await caption(page).innerText(),
  await page.locator(".delivery-note").innerText(),
  await page.locator(".scene").innerHTML(),
];

test.describe("with a clock the test controls", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto("#/simulate?policy=key");
    await expect(button(page, "Play")).toBeVisible();
    await page.clock.pauseAt(Date.now() + 60_000);
  });

  test("playing to the end shows exactly what Skip to results shows", async ({ page }) => {
    await button(page, "Play").click();
    await page.clock.runFor(2_000);
    await expect(caption(page)).toHaveText("Day 1. Peak season, Key customers first. The pickers take 3,928 cartons off the racks.");
    await page.getByRole("radio", { name: "2x" }).click();
    await page.clock.runFor(30_000);
    await expect(button(page, "Read the ledger")).toBeVisible();
    const played = await papers(page);

    await button(page, "Start over").click();
    await button(page, "Skip to results").click();
    await expect(page.locator(".ledger-spot")).toBeFocused();
    expect(await papers(page)).toEqual(played);
  });

  test("the day plays in order: supplier, shops, picking, loading, delivery note", async ({ page }) => {
    await button(page, "Next day").click();
    await button(page, "Next day").click();
    await button(page, "Play").click();
    const seen: string[] = [];
    for (let i = 0; i < 24; i++) {
      await page.clock.runFor(500);
      const text = (await caption(page).innerText()).replace(/\s+/g, " ");
      if (text !== seen.at(-1)) seen.push(text);
    }
    expect(seen.slice(0, 5)).toEqual([
      "Day 3. Peak season, Key customers first. The supplier brings 10,588 cartons.",
      "Day 3. Peak season, Key customers first. 65 orders come in, for 6,559 cartons.",
      "Day 3. Peak season, Key customers first. The pickers take 3,928 cartons off the racks.",
      "Day 3. Peak season, Key customers first. 3,928 cartons go onto the truck, for 23 orders.",
      "Day 3. Peak season, Key customers first. 3,928 cartons sent. 6,645 cartons still owed.",
    ]);
  });

  test("Pause holds the picture, Play carries on, and a hidden tab pauses by itself", async ({ page }) => {
    await button(page, "Play").click();
    await page.clock.runFor(3_000);
    await button(page, "Pause").click();
    const held = await papers(page);
    await page.clock.runFor(5_000);
    expect(await papers(page)).toEqual(held);

    await button(page, "Play").click();
    await page.clock.runFor(500);
    expect(await papers(page)).not.toEqual(held);

    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(button(page, "Play")).toBeVisible();
  });

  test("every control works from the keyboard", async ({ page }) => {
    await button(page, "Play").focus();
    await page.keyboard.press("Enter");
    await expect(button(page, "Pause")).toBeFocused();
    await page.clock.runFor(500);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("radio", { name: "1x" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "2x" })).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(button(page, "Next day")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(caption(page)).toContainText("Day 1. Peak season, Key customers first. 3,928 cartons sent.");
    await page.keyboard.press("Tab");
    await expect(button(page, "Skip to results")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator(".ledger-spot")).toBeFocused();
  });

  test("a running week is accessible and never scrolls sideways", async ({ page }) => {
    await button(page, "Play").click();
    await page.clock.runFor(4_000);
    await button(page, "Pause").click();
    await expectNoSidewaysScroll(page);
    // The accessibility checker needs a running clock. The week itself stays paused.
    await page.clock.resume();
    await expectAccessible(page);
  });
});

test("changing the policy halfway starts the new week from the beginning", async ({ page }) => {
  await page.goto("#/simulate?policy=key");
  await button(page, "Next day").click();
  await page.getByRole("radio", { name: /^Proportional/ }).click();
  await expect(caption(page)).toContainText("Day 1. Peak season, Proportional. 64 orders come in");
  await expect(button(page, "Play")).toBeVisible();
});

test.describe("for visitors who prefer less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the week is told in still pictures, one per day", async ({ page }) => {
    await page.goto("#/simulate?policy=key");
    await expect(button(page, "Next day")).toHaveCount(1);
    await expect(button(page, "Play")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "2x" })).toHaveCount(0);
    for (let day = 1; day <= 6; day++) {
      await button(page, "Next day").click();
      await expect(caption(page)).toContainText(`Day ${day}. Peak season, Key customers first. 3,928 cartons sent.`);
    }
    await expect(page.getByRole("region", { name: /Peak season/ })).toContainText("93 of 300 orders");
    const moving = await page.evaluate(() => document.getAnimations().length);
    expect(moving).toBe(0);
    await button(page, "Read the ledger").click();
    await expect(page.locator(".ledger-spot")).toBeFocused();
  });
});
