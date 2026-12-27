import { expect, expectAccessible, expectNoSidewaysScroll, test } from "./support";

test("Next day walks through the week and ends at the ledger", async ({ page }) => {
  await page.goto("#/simulate?policy=key");
  const next = page.getByRole("button", { name: "Next day" });
  const note = page.getByRole("region", { name: /Delivery note/ });
  for (let day = 1; day <= 6; day++) {
    await next.click();
    await expect(note).toHaveAccessibleName(`Delivery note, day ${day}`);
    await expect(note.locator(".stamp")).toBeVisible();
  }
  await expect(next).toBeDisabled();
  await expect(note).toContainText("5,899 short");

  const ledger = page.getByRole("region", { name: "Peak season, key customers first" });
  await expect(ledger).toContainText("Small shops got 19.2%");
  await expect(ledger).toContainText("Rp 707,118,784");
  await expect(ledger).toContainText("None of them differs from its invoice.");
  await expect(ledger.getByText("View SQL")).toHaveCount(6);
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);

  // The button that was pressed is switched off or gone, so the main button takes over the keyboard.
  await expect(page.getByRole("button", { name: "Read the ledger" })).toBeFocused();
  await page.getByRole("button", { name: "Start over" }).press("Enter");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeFocused();
  await expect(ledger).toBeHidden();
  await expect(next).toBeEnabled();
});

test("Skip to results shows the same ledger", async ({ page }) => {
  await page.goto("#/simulate?policy=key");
  await page.getByRole("button", { name: "Skip to results" }).click();
  await expect(page.getByRole("region", { name: /Peak season/ })).toContainText("93 of 300 orders");
});

test("the week and the policy can be changed by keyboard", async ({ page }) => {
  await page.goto("#/simulate");
  await page.getByRole("radio", { name: /Peak season/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /Stock shortage/ })).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /Key customers first/ })).toBeChecked();
  await expect(page).toHaveURL(/condition=shortage&policy=key/);

  const skip = page.getByRole("button", { name: "Skip to results" });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Stock shortage, key customers first" })).toContainText("The same week, all four ways");
});

test("the normal week ends with everyone served, and blames nobody", async ({ page }) => {
  await page.goto("#/simulate?condition=normal");
  await page.getByRole("button", { name: "Skip to results" }).click();
  await expect(page.locator(".caption")).toHaveText("Day 6. Normal week, First come, first served. 0 cartons sent. Nobody is waiting.");
  const ledger = page.getByRole("region", { name: "Normal week, first come, first served" });
  await expect(ledger.locator(".stamp")).toHaveText("Everyone served on time");
  await expect(ledger).toContainText("Nobody. Every shop got everything it ordered.");
  await expect(ledger).toContainText("None of them differs from its invoice.");
  await expectNoSidewaysScroll(page);
});

test.describe("when the database file does not arrive", () => {
  test.use({ allowedErrors: [/Failed to load resource|The calculation failed/] });

  test("the page says so, and trying again works", async ({ page, context }) => {
    await context.route("**/*.wasm", (route) => route.abort());
    await page.goto("#/simulate");
    await page.getByRole("button", { name: "Skip to results" }).click();
    const alert = page.getByRole("alert").first();
    await expect(alert).toContainText("We could not count");
    await expectAccessible(page);
    await context.unroute("**/*.wasm");
    await alert.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator("#content")).toBeFocused();
    await expect(page.getByRole("region", { name: /Peak season/ })).toContainText("178 of 300 orders");
  });

  test("the same goes for the calculation itself", async ({ page, context }) => {
    await context.route("**/worker-*.js", (route) => route.abort());
    await page.goto("#/trace");
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("We could not count");
    await context.unroute("**/worker-*.js");
    await alert.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Ordered on day")).toBeVisible();
  });
});

test("the delivery note tells what each shop waited for and got", async ({ page }) => {
  await page.goto("#/simulate?policy=key");
  for (let day = 1; day <= 3; day++) await page.getByRole("button", { name: "Next day" }).click();
  const row = (name: string) => page.locator(".delivery-note").getByRole("row", { name });
  await expect(row("Dizzy Teapot Supermarket")).toHaveText(/1,3881,388$/);
  await expect(row("Yawning Goat Mart")).toHaveText(/644147$/);
  await expect(row("Warung Late Again")).toHaveText(/2610$/);
  await expect(row("All shops together")).toHaveText(/10,5733,928$/);
});

test("a slow connection shows a waiting line, not an empty page", async ({ page, context }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await context.route("**/*.wasm", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("#/simulate");
  await page.getByRole("button", { name: "Skip to results" }).click();
  await expect(page.getByText("Counting the week...")).toBeVisible();
  release();
  await expect(page.getByRole("region", { name: /Peak season/ })).toContainText("178 of 300 orders");
});

test("the first screen says which day, week and policy is playing", async ({ page }) => {
  await page.goto("#/simulate?condition=shortage&policy=proportional");
  await expect(page.locator(".caption span")).toHaveText("Day 1. Stock shortage, Proportional.");
  await expect(page.locator(".caption span")).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("Showing 3 of 30 shops as examples.")).toBeInViewport({ ratio: 1 });
});

test("on small screens the day's result and stamp are in view together with the scene", async ({ page }) => {
  await page.goto("#/simulate?policy=key");
  for (let day = 1; day <= 3; day++) await page.getByRole("button", { name: "Next day" }).click();
  const onScene = page.locator(".scene-stamp");
  if (page.viewportSize()!.width > 900) {
    // Here the whole delivery note lies next to the scene.
    await expect(onScene).toBeHidden();
    await expect(page.locator(".delivery-note .stamp")).toBeInViewport();
    return;
  }
  await page.locator(".scene").scrollIntoViewIfNeeded();
  await expect(onScene).toHaveText("6,645 short");
  await expect(onScene).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".caption")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".caption")).toContainText("3,928 cartons sent. 6,645 cartons still owed.");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(onScene).toBeHidden();
});

test("at every width the title and the note stay clear of the drawing", async ({ page }) => {
  await page.goto("#/simulate");
  await expect(page.locator(".examples")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [768, 820, 895, 896, 897, 912, 960, 1024, 1100, 1180, 1280, 1343, 1345, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    // Looks below the letters: is any wall, floor or road drawn there?
    const crossed = await page.evaluate(() => {
      const scene = document.querySelector(".stage .scene")!;
      return [".simulate > h1", ".examples"].filter((selector) => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(selector)!);
        const { left, right, top, bottom } = range.getBoundingClientRect();
        window.scrollTo(0, 0);
        for (let x = left; x <= right; x += 3) {
          for (let y = top; y <= bottom; y += 3) {
            if (document.elementsFromPoint(x, y).some((e) => e !== scene && scene.contains(e))) return true;
          }
        }
        return false;
      });
    });
    expect(crossed, `at ${width} px`).toEqual([]);
  }
});
