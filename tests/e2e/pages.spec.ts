import { readFileSync } from "node:fs";
import { expect, expectAccessible, expectNoSidewaysScroll, test } from "./support";

const PAGES = [
  { name: "Overview", hash: "#/", ready: "Showing 3 of 30 shops" },
  { name: "Simulate", hash: "#/simulate", ready: "The week’s ledger is written after day 6." },
  { name: "Warehouse", hash: "#/warehouse", ready: "Over the whole week the pickers walk" },
  { name: "Order trace", hash: "#/trace", ready: "Ordered on day" },
  { name: "Method", hash: "#/method", ready: "In SAP terms" },
  { name: "Business decisions", hash: "#/documents/decisions", ready: "during peak demand" },
  { name: "Results document", hash: "#/documents/results", ready: "Findings for peak season" },
  { name: "Unknown page", hash: "#/nowhere", ready: "Nothing on this shelf" },
];

for (const { name, hash, ready } of PAGES) {
  test(`${name} opens, fits the screen and is accessible`, async ({ page }) => {
    await page.goto(hash);
    await expect(page.getByText(ready).first()).toBeVisible();
    // Opened directly, and again after a reload, as from a shared link.
    await page.evaluate(() => document.fonts.ready);
    await page.reload();
    await expect(page.getByText(ready).first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
  });
}

test("Overview compares four policies without starting a simulation", async ({ page }) => {
  let workers = 0;
  page.on("worker", () => workers++);
  await page.goto("");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Who gets the stock when there isn’t enough?");
  for (const policy of ["fcfs", "key", "proportional", "margin"]) await expect(page.locator(`[data-policy=${policy}]`)).toBeVisible();
  await expect(page.locator("[data-policy=key]")).toContainText("19.2%");
  await expect(page.getByText("Picking is the limit.")).toContainText("In a stock shortage, stock is the limit. In a normal week, neither is.");
  await expect(page.getByText("Simulated data.")).toBeVisible();
  expect(workers).toBe(0);
  await page.getByRole("link", { name: "Play the week" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Play the week");
});

test("the first screen of the overview has the main finding and the way into the week", async ({ page }) => {
  await page.goto("");
  await expect(page.getByText("All four policies ship the same 23,568 cartons")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("link", { name: "Play the week" }).first()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("img", { name: /^Day 3/ })).toBeVisible();
  await expect(page.getByText("Showing 3 of 30 shops")).toBeVisible();
});

test("on the margin chart every label lies next to its own point and touches nothing else", async ({ page }) => {
  await page.goto("");
  const drawn = page.locator(".graph-paper .point:visible");
  await expect(drawn).toHaveCount(4);
  await page.evaluate(() => document.fonts.ready);
  const points = await drawn.evaluateAll((groups) =>
    groups.map((g) => {
      // The square as drawn, with its outline. Browsers disagree on how much room a sharp corner takes.
      const square = g.querySelector<SVGPathElement>(".carton-full")!;
      const { x, y, width, height } = square.getBBox();
      const { a: scale, e: left, f: top } = square.getScreenCTM()!;
      const line = parseFloat(getComputedStyle(square).strokeWidth);
      return {
        name: g.querySelector("text")!.textContent,
        mark: new DOMRect(left + (x - line / 2) * scale, top + (y - line / 2) * scale, (width + line) * scale, (height + line) * scale).toJSON() as DOMRect,
        label: g.querySelector("text")!.getBoundingClientRect().toJSON() as DOMRect,
      };
    }),
  );
  const gap = (a: DOMRect, b: DOMRect) =>
    Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
  const paper = (await page.locator(".graph-paper svg:visible").boundingBox())!;
  for (const { name, mark, label } of points) {
    expect(gap(mark, label), name).toBeLessThan(12);
    expect(label.right, name).toBeLessThanOrEqual(paper.x + paper.width);
    for (const other of points.filter((p) => p.name !== name)) {
      expect(gap(other.label, label), `${name} and ${other.name}`).toBeGreaterThan(0);
      expect(gap(other.mark, label), `${name} and the point of ${other.name}`).toBeGreaterThan(gap(mark, label));
      expect(gap(other.mark, mark)).toBeGreaterThan(0);
    }
  }
});

test("the menu reaches every page and carries the chosen week along", async ({ page }) => {
  await page.goto("#/simulate?condition=normal&policy=margin");
  const menu = page.getByRole("navigation", { name: "Pages" });
  for (const name of ["Warehouse", "Order trace", "Method", "Overview", "Simulate"]) {
    await menu.getByRole("link", { name, exact: true }).click();
    await expect(menu.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
  }
  await expect(page.getByRole("radio", { name: /Normal week/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /Highest margin first/ })).toBeChecked();
});

test("every page with results says that its data is simulated", async ({ page }) => {
  for (const hash of ["#/", "#/simulate", "#/warehouse", "#/trace", "#/method", "#/documents/results"]) {
    await page.goto(hash);
    await expect(page.getByText("Simulated data. Prices exclude tax.")).toBeInViewport({ ratio: 1 });
  }
});

test("the skip link jumps over the menu", async ({ page, browserName }) => {
  await page.goto("");
  const skip = page.getByRole("link", { name: "Skip to the content" });
  // Safari passes over links with Tab, unless its owner chose otherwise. There, only the jump is tested.
  if (browserName === "webkit") await skip.focus();
  else await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
});

test("View SQL shows the query that ran", async ({ page }) => {
  await page.goto("");
  for (const [about, file] of [["the four policies", "kpi_by_policy"], ["the customer tiers", "service_by_tier"]]) {
    await page.getByText(`View SQL for ${about}`).click();
    const query = readFileSync(`src/reporting/queries/${file}.sql`, "utf8").replace(/\r/g, "").trim();
    expect(await page.getByLabel(`SQL for ${about}`).textContent()).toBe(query);
  }
  await expectNoSidewaysScroll(page);
});

test("Warehouse shows both routes for a chosen order, round by round", async ({ page }) => {
  await page.goto("#/warehouse");
  const order = page.getByRole("combobox", { name: "Order" });
  const listed = page.getByRole("img", { name: /^Route in the order of the list/ });
  const shortest = page.getByRole("img", { name: /^Shortest route/ });
  await expect(listed).toBeVisible();

  // The same seven bins, in the order of the order lines and in the best order.
  await order.selectOption("SO101");
  await expect(page).toHaveURL(/order=SO101/);
  await expect(listed).toHaveAccessibleName("Route in the order of the list: A04-09, A01-05, A04-08, A02-02, A02-09, A04-10, A03-10. 180 m.");
  await expect(shortest).toHaveAccessibleName("Shortest route: A02-02, A02-09, A03-10, A04-10, A04-08, A04-09, A01-05. 84 m.");
  await expect(page.locator("figure", { has: listed }).locator(".hand")).toHaveText("180 m");
  await expect(page.locator("figure", { has: shortest }).locator(".hand")).toHaveText("84 m");

  await page.getByRole("combobox", { name: "when we serve" }).selectOption("key");
  await page.getByRole("combobox", { name: "in a" }).selectOption("normal");
  await expect(page).toHaveURL(/condition=normal&policy=key/);
  await expect(page.getByText("Over the whole week the pickers walk")).toBeVisible();
  await expectNoSidewaysScroll(page);
});

for (const [path, ready] of [["warehouse", "Over the whole week"], ["trace", "Ordered on day"]]) {
  test(`${path} keeps the keyboard where it is when the week changes`, async ({ page }) => {
    await page.goto(`#/${path}`);
    await expect(page.getByText(ready!)).toBeVisible();
    const week = page.getByRole("combobox", { name: "in a" });
    for (const condition of ["normal", "peak"]) {
      await week.focus();
      await week.selectOption(condition);
      await expect(page).toHaveURL(new RegExp(`condition=${condition}`));
      await expect(page.getByText(ready!)).toBeVisible();
      await expect(week).toBeFocused();
    }
  });
}

for (const path of ["warehouse", "trace"]) {
  test(`${path} says so when the address names an order that does not exist`, async ({ page }) => {
    await page.goto(`#/${path}?order=SO999`);
    await expect(page.getByText("There is no order SO999. This is SO")).toBeVisible();
  });

  test(`${path} keeps following the same order when the policy changes`, async ({ page }) => {
    await page.goto(`#/${path}`);
    const order = page.getByRole("combobox", { name: "Order" });
    await expect(order).toBeEnabled();
    const first = await order.inputValue();
    for (const policy of ["key", "proportional", "margin", "fcfs"]) {
      await page.getByRole("combobox", { name: "when we serve" }).selectOption(policy);
      await expect(page).toHaveURL(new RegExp(`policy=${policy}&order=${first}`));
      const shown = await order.inputValue();
      if (shown !== first) await expect(page.getByText(`Nothing of ${first} was picked this week`)).toBeVisible();
    }
  });
}

test("Order trace follows one order from reservation to invoice", async ({ page }) => {
  await page.goto("#/trace?condition=peak&policy=key&order=SO048");
  const slip = page.locator(".order-slip");
  await expect(slip).toContainText("Yawning Goat Mart");
  await expect(slip).toContainText("On time, in full");
  const days = page.locator(".days > li");
  await expect(days).toHaveCount(2);
  await expect(days.first()).toContainText("53 cartons reserved, waiting for a picker.");
  await expect(days.last()).toContainText("The order is complete.");
  await expect(page.getByText("Rp 25,810,260")).toBeVisible();
  // The two days follow each other closely, with no hole in between.
  const lineOfText = (await page.getByText("53 cartons reserved, waiting for a picker.").boundingBox())!;
  expect(lineOfText.height).toBeLessThan(80);

  await page.getByRole("combobox", { name: "when we serve" }).selectOption("margin");
  await expect(page).toHaveURL(/policy=margin/);
  await expectAccessible(page);
});

test("Method opens the project's documents, and the chosen week comes along", async ({ page }) => {
  await page.goto("#/method?condition=normal&policy=margin");
  await page.getByRole("link", { name: "Business decisions" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/decisions/i);
  await expect(page.locator("#content")).toBeFocused();
  await page.getByRole("link", { name: "Back to Method" }).click();
  await page.getByRole("link", { name: "Simulate" }).click();
  await expect(page.getByText("Day 1. Normal week, Highest margin first.")).toBeVisible();
});

test.describe("content security policy", () => {
  test.use({ allowedErrors: [/Content[ -]Security[ -]Policy|evil\.example/i] });
  test("the page runs no foreign script and asks no other server", async ({ page }) => {
    await page.goto("");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const got = await page.evaluate(async () => {
      const script = document.createElement("script");
      script.textContent = "document.title = 'taken over'";
      document.body.append(script);
      const blocked = new Promise<string>((resolve) => addEventListener("securitypolicyviolation", (e) => e.effectiveDirective === "connect-src" && resolve(e.blockedURI)));
      const answer = await fetch("https://evil.example/").then(() => "answered", () => "refused");
      return { title: document.title, answer, blocked: await blocked };
    });
    expect(got.title).not.toBe("taken over");
    expect(got.answer).toBe("refused");
    expect(got.blocked).toContain("evil.example");
  });
});
