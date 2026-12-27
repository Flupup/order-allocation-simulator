import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative paths, so the site works in any folder.
  base: "./",
  plugins: [react()],
  worker: { format: "es" },
  test: { fsModuleCache: false, testTimeout: 60_000, include: ["tests/**/*.test.ts"], exclude: ["tests/e2e/**"] },
});
