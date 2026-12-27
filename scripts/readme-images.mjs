// Takes the pictures in README.md from the built app: npm run readme-images
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const FOLDER = "docs/images";
const DAY = 3;

mkdirSync(FOLDER, { recursive: true });
const server = await preview({ preview: { port: 4198, strictPort: false }, base: "/order-allocation-simulator/", logLevel: "error" });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });
const open = async (hash, viewport) => {
  // Without motion the week is told in still pictures, so every run gives the same image.
  const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
  await page.goto(server.resolvedUrls.local[0] + hash);
  await page.evaluate(() => document.fonts.ready);
  return page;
};

const overview = await open("#/", { width: 1280, height: 860 });
await overview.locator(".snapshot .scene").waitFor();
// Down to the end of the noteboard, so that all four notes are whole.
const board = await overview.locator(".pinboard").boundingBox();
await overview.screenshot({ path: `${FOLDER}/overview.png`, fullPage: true, clip: { x: 0, y: 0, width: 1280, height: Math.floor(board.y + board.height) } });

const simulate = await open("#/simulate?policy=key", { width: 1280, height: 860 });
for (let day = 1; day <= DAY; day++) await simulate.getByRole("button", { name: "Next day" }).click();
await simulate.locator(".delivery-note .stamp").waitFor();
await simulate.mouse.move(0, 0);
await simulate.screenshot({ path: `${FOLDER}/simulate.png` });

await browser.close();
await server.close();
console.log(`${FOLDER}/overview.png and ${FOLDER}/simulate.png written`);
