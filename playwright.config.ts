import { defineConfig } from "@playwright/test";

const PORT = 4207;

/** Every test runs at three widths, against the production build in a subfolder, as on GitHub Pages. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 5,
  reporter: "line",
  forbidOnly: true,
  use: { baseURL: `http://localhost:${PORT}/order-allocation-simulator/`, channel: process.env.BROWSER_CHANNEL ?? "msedge", screenshot: "only-on-failure" },
  projects: [
    { name: "360", use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: "768", use: { viewport: { width: 768, height: 1024 } } },
    { name: "1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx vite preview --base /order-allocation-simulator/ --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/order-allocation-simulator/`,
    reuseExistingServer: false,
  },
});
