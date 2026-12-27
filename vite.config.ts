import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** The site loads its own files and nothing else. WebAssembly is for SQLite: some browsers hold the worker to the rules of the page. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "connect-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/** Only in the build: the development server needs inline scripts and a socket. */
const contentSecurityPolicy: Plugin = {
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: POLICY }, injectTo: "head-prepend" }],
};

/** Everything that ends up in the published files. Their licences ask for the text to travel along. */
const PUBLISHED = ["react", "react-dom", "scheduler", "sql.js"];

const libraryLicences: Plugin = {
  name: "library-licences",
  apply: "build",
  generateBundle() {
    const source = PUBLISHED.map((name) => {
      const text = readFileSync(`node_modules/${name}/LICENSE`, "utf8").replace(/\r/g, "").trim();
      return `${name}\n${"=".repeat(name.length)}\n\n${text}\n`;
    }).join("\n\n");
    this.emitFile({ type: "asset", fileName: "library-licences.txt", source });
  },
};

export default defineConfig({
  // Relative paths, so the site works in any folder.
  base: "./",
  plugins: [react(), contentSecurityPolicy, libraryLicences],
  worker: { format: "es" },
  test: { fsModuleCache: false, testTimeout: 60_000, include: ["tests/**/*.test.ts"], exclude: ["tests/e2e/**"] },
});
