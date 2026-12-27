import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "coverage", "playwright-report", "test-results", "private"] },
  js.configs.recommended,
  { files: ["scripts/**/*.mjs"], languageOptions: { globals: { process: "readonly", console: "readonly", document: "readonly", performance: "readonly", PerformanceObserver: "readonly", requestAnimationFrame: "readonly" } } },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
  { files: ["src/ui/**/*.{ts,tsx}"], extends: [reactHooks.configs.flat.recommended] },
  {
    // The engine must stay pure: same input, same output, no outside world.
    files: ["src/engine/**/*.ts"],
    rules: {
      "no-restricted-globals": ["error", "Date", "window", "document", "fetch", "localStorage"],
      "no-restricted-properties": ["error", { object: "Math", property: "random" }],
      "no-restricted-imports": ["error", { patterns: ["react*", "sql.js", "**/ui/**", "**/data/**", "**/reporting/**"] }],
    },
  },
);
