// Takes full-page screenshots of every page at three widths: node scripts/screenshots.mjs [folder] [name filter] [widths]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const [folder = "private/screenshots", filter = "", widths = "360,768,1440"] = process.argv.slice(2);
const HEIGHTS = { 360: 740, 768: 1024, 1440: 900 };

const click = (name) => (page) => page.getByRole("button", { name }).click();
const SHOTS = [
  { name: "overview", hash: "#/" },
  { name: "simulate-morning", hash: "#/simulate?policy=key" },
  { name: "simulate-day3", hash: "#/simulate?policy=key", act: async (p) => { for (let i = 0; i < 3; i++) await click("Next day")(p); } },
  { name: "simulate-results", hash: "#/simulate?policy=key", act: async (p) => { await click("Skip to results")(p); await p.getByText("priced again from the price").waitFor(); } },
  { name: "simulate-normal", hash: "#/simulate?condition=normal", act: async (p) => { await click("Skip to results")(p); await p.getByText("priced again from the price").waitFor(); } },
  { name: "warehouse", hash: "#/warehouse", ready: "Over the whole week" },
  { name: "trace", hash: "#/trace?policy=key", ready: "Ordered on day" },
  { name: "method", hash: "#/method" },
  { name: "document", hash: "#/documents/results" },
  { name: "lost", hash: "#/nowhere" },
].filter((s) => s.name.includes(filter));

mkdirSync(folder, { recursive: true });
const server = await preview({ preview: { port: 4199, strictPort: false }, base: "/order-allocation-simulator/", logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: "msedge" });
const jobs = widths.split(",").flatMap((width) => SHOTS.map((shot) => ({ ...shot, width: Number(width) })));
const run = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const page = await browser.newPage({ viewport: { width: job.width, height: HEIGHTS[job.width] }, reducedMotion: job.motion ? "no-preference" : "reduce" });
    page.on("console", (m) => m.type() === "error" && console.log(job.name, job.width, "console:", m.text()));
    page.on("pageerror", (e) => console.log(job.name, job.width, "error:", e.message));
    try {
      await page.goto(url + job.hash);
      await page.locator("main").waitFor();
      if (job.name.startsWith("simulate")) await page.locator(".scene").waitFor();
      if (job.ready) await page.getByText(job.ready).first().waitFor();
      await job.act?.(page);
      await page.evaluate(() => document.fonts.ready);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 0) console.log(job.name, job.width, `scrolls sideways by ${wide}px`);
      await page.screenshot({ path: `${folder}/${job.name}-${job.width}.png`, fullPage: true });
    } catch (error) {
      console.log(job.name, job.width, "FAILED", error.message.split("\n")[0]);
    }
    await page.close();
  }
};
await Promise.all(Array.from({ length: 5 }, run));
await browser.close();
await server.close();
