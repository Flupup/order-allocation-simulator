import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: { fsModuleCache: false, testTimeout: 60_000, include: ["tests/**/*.test.ts"], exclude: ["tests/e2e/**"] },
});
