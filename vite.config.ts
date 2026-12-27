import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: { fsModuleCache: false, include: ["tests/**/*.test.ts"], exclude: ["tests/e2e/**"] },
});
