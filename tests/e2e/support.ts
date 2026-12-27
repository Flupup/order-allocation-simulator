import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

/** Every test fails if the page logs an error, crashes, or asks another server for anything. */
export const test = base.extend<{ allowedErrors: RegExp[]; watched: void }>({
  allowedErrors: [[], { option: true }],
  watched: [
    async ({ page, allowedErrors, baseURL, browserName }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => {
        if (["error", "warning"].includes(m.type())) problems.push(`${m.text()} ${m.location().url}`);
      });
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("request", (r) => {
        if (!r.url().startsWith(new URL(baseURL!).origin) && !/^(data|blob):/.test(r.url())) problems.push(`outside request: ${r.url()}`);
      });
      await use();
      // WebKit says this about fonts that it does use, straight from its cache.
      const allowed = browserName === "webkit" ? [...allowedErrors, /woff2 was preloaded using link preload but not used/] : allowedErrors;
      expect(problems.filter((p) => !allowed.some((a) => a.test(p)))).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function expectNoSidewaysScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra).toBe(0);
}

export async function expectAccessible(page: Page) {
  // A stamp that is still coming down is half transparent for a moment. Judge the page once it has landed.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.impact}: ${v.id}, ${v.nodes.map((n) => n.target.join(" ")).join("; ")}`)).toEqual([]);
}
