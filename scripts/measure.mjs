// Measures loading and animation on a simulated mid-range phone: node scripts/measure.mjs
// Phone: 412 x 915 px at 2.625x, processor slowed 4 times, 4G at 9 Mbit/s with 170 ms delay (the Lighthouse "slow 4G" delay is similar).
import { chromium } from "@playwright/test";
import { preview } from "vite";

const PLAY_SECONDS = 18;
const server = await preview({ preview: { port: 4211 }, base: "/order-allocation-simulator/", logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });

async function phone() {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const devtools = await context.newCDPSession(page);
  await devtools.send("Network.enable");
  await devtools.send("Network.emulateNetworkConditions", { offline: false, latency: 170, downloadThroughput: (9e6 / 8) * 0.9, uploadThroughput: 1e6 / 8 });
  await devtools.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return { context, page };
}

const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;
const middle = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function load(hash, ready) {
  const { context, page } = await phone();
  const started = Date.now();
  await page.goto(url + hash, { waitUntil: "commit" });
  await page.locator(ready).first().waitFor();
  const readyAfter = Date.now() - started;
  await page.waitForLoadState("networkidle");
  const paint = await page.evaluate(
    () =>
      new Promise((resolve) => {
        new PerformanceObserver((list) => {
          const first = performance.getEntriesByName("first-contentful-paint")[0].startTime;
          resolve({ first, largest: list.getEntries().at(-1).startTime });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
  );
  await context.close();
  return { ...paint, readyAfter };
}

// The first page in a new browser also pays for starting the browser itself, so it does not count.
await load("#/", ".pinned");
for (const [name, hash, ready] of [
  ["Overview", "#/", ".pinned"],
  ["Overview with its picture", "#/", ".snapshot .scene"],
  ["Simulate", "#/simulate", ".scene"],
  ["Order trace", "#/trace", ".order-slip"],
]) {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await load(hash, ready));
  const of = (key) => seconds(middle(runs.map((r) => r[key])));
  console.log(`${name}: first paint ${of("first")}, largest paint ${of("largest")}, content ready ${of("readyAfter")} (middle of 3)`);
}

const { context, page } = await phone();
await page.goto(`${url}#/simulate?policy=key`);
await page.locator(".scene").waitFor();
await page.getByRole("button", { name: "Next day" }).click();
await page.getByRole("button", { name: "Next day" }).click();
await page.getByRole("button", { name: "Play", exact: true }).click();
const gaps = await page.evaluate(
  (duration) =>
    new Promise((resolve) => {
      const gaps = [];
      let last = performance.now();
      const end = last + duration;
      const next = (now) => {
        gaps.push(now - last);
        last = now;
        if (now < end) requestAnimationFrame(next);
        else resolve(gaps.slice(1));
      };
      requestAnimationFrame(next);
    }),
  PLAY_SECONDS * 1000,
);
gaps.sort((a, b) => a - b);
const share = (limit) => `${((100 * gaps.filter((g) => g > limit).length) / gaps.length).toFixed(1)}%`;
console.log(
  `Playing day 3 and 4 for ${PLAY_SECONDS} s: ${((1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0)).toFixed(1)} frames per second, ` +
    `middle frame ${middle(gaps).toFixed(1)} ms, 95th percentile ${gaps[Math.floor(gaps.length * 0.95)].toFixed(1)} ms, longest ${gaps.at(-1).toFixed(0)} ms, ` +
    `over 33 ms ${share(34)}, over 50 ms ${share(50)}`,
);
await context.close();
await browser.close();
await server.close();
