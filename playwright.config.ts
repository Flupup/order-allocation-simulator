import { defineConfig } from "@playwright/test";

const PORT = 4207;

const WIDTHS = [
  { name: "360", use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
  { name: "768", use: { viewport: { width: 768, height: 1024 } } },
  { name: "1024", use: { viewport: { width: 1024, height: 768 } } },
  { name: "1440", use: { viewport: { width: 1440, height: 900 } } },
];
/** The same tests in the engines of Firefox and Safari: npm run test:other-browsers */
const inBrowser = (browserName: "firefox" | "webkit") =>
  WIDTHS.map(({ name, use }) => ({ name: `${browserName} ${name}`, use: { ...use, browserName } }));

/** Every test runs at four widths, against the production build in a subfolder, as on GitHub Pages. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 5,
  reporter: "line",
  forbidOnly: true,
  expect: { timeout: 15_000 },
  // WebKit needs longer to step through a whole week frame by frame.
  timeout: process.env.OTHER_BROWSERS ? 90_000 : 60_000,
  use: { baseURL: `http://localhost:${PORT}/order-allocation-simulator/`, screenshot: "only-on-failure" },
  projects: process.env.OTHER_BROWSERS ? [...inBrowser("firefox"), ...inBrowser("webkit")] : WIDTHS.map(({ name, use }) => ({ name, use: { ...use, channel: process.env.BROWSER_CHANNEL ?? "msedge" } })),
  webServer: {
    command: `npx vite preview --base /order-allocation-simulator/ --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/order-allocation-simulator/`,
    reuseExistingServer: false,
  },
});
