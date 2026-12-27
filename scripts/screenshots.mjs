// Takes full-page screenshots of every page at four widths: node scripts/screenshots.mjs [folder] [name filter] [widths]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const [folder = "private/screenshots", filter = "", widths = "360,768,1024,1440"] = process.argv.slice(2);
const HEIGHTS = { 360: 740, 768: 1024, 1024: 768, 1440: 900 };

const click = (name) => (page) => page.getByRole("button", { name }).click();
const SHOTS = [
  { name: "overview", hash: "#/", picture: true },
  { name: "simulate-morning", hash: "#/simulate?policy=key", motion: true },
  { name: "simulate-day3", hash: "#/simulate?policy=key", act: async (p) => { for (let i = 0; i < 3; i++) await click("Next day")(p); } },
  { name: "simulate-results", hash: "#/simulate?policy=key", act: async (p) => { await click("Skip to results")(p); await p.getByText("priced again from the price").waitFor(); } },
  { name: "simulate-normal", hash: "#/simulate?condition=normal", act: async (p) => { await click("Skip to results")(p); await p.getByText("priced again from the price").waitFor(); } },
  { name: "warehouse", hash: "#/warehouse", ready: "Over the whole week" },
  { name: "trace", hash: "#/trace?policy=key", ready: "Ordered on day" },
  { name: "method", hash: "#/method" },
  { name: "document", hash: "#/documents/results" },
  { name: "lost", hash: "#/nowhere" },
].filter((s) => s.name.includes(filter));

/** Day 3 of the peak week, with the time after pressing Play. It is the day the supplier comes. */
const STEPS = [
  ["1-calendar-page-falls", 17_700],
  ["2-supplier-unloads", 18_900],
  ["3-racks-full", 20_300],
  ["4-shops-arrive", 21_000],
  ["5-shops-waiting", 22_100],
  ["6-picking", 24_200],
  ["7-picking-almost-done", 25_300],
  ["8-loading-the-truck", 26_300],
  ["9-note-being-written", 27_600],
  ["10-truck-leaves", 28_500],
  ["11-note-stamped", 29_099],
];
const playDay3 = async (page, name, width) => {
  await page.clock.pauseAt(Date.now() + 1000);
  let shown = 0;
  await page.getByRole("button", { name: "Play" }).click();
  for (const [step, at] of STEPS) {
    await page.clock.runFor(at - shown);
    shown = at;
    // The stamp falls on the browser's own clock.
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${folder}/${name}-${step}-${width}.png` });
  }
};
if ("play-day3".includes(filter)) SHOTS.unshift({ name: "play-day3", hash: "#/simulate?policy=key", play: playDay3 });

mkdirSync(folder, { recursive: true });
const server = await preview({ preview: { port: 4199, strictPort: false }, base: "/order-allocation-simulator/", logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });
const jobs = widths.split(",").flatMap((width) => SHOTS.map((shot) => ({ ...shot, width: Number(width) })));
const run = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const page = await browser.newPage({ viewport: { width: job.width, height: HEIGHTS[job.width] }, reducedMotion: job.play || job.motion ? "no-preference" : "reduce" });
    page.on("console", (m) => m.type() === "error" && console.log(job.name, job.width, "console:", m.text()));
    page.on("pageerror", (e) => console.log(job.name, job.width, "error:", e.message));
    try {
      if (job.play) await page.clock.install();
      await page.goto(url + job.hash);
      await page.locator("main").waitFor();
      if (job.name.startsWith("simulate") || job.picture) await page.locator(".scene").waitFor();
      if (job.ready) await page.getByText(job.ready).first().waitFor();
      await job.act?.(page);
      await page.evaluate(() => document.fonts.ready);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 0) console.log(job.name, job.width, `scrolls sideways by ${wide}px`);
      if (job.play) await job.play(page, job.name, job.width);
      else await page.screenshot({ path: `${folder}/${job.name}-${job.width}.png`, fullPage: true });
    } catch (error) {
      console.log(job.name, job.width, "FAILED", error.message.split("\n")[0]);
    }
    await page.close();
  }
};
await Promise.all(Array.from({ length: 5 }, run));
await browser.close();
await server.close();
