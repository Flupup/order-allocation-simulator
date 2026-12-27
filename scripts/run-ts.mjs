// Runs a TypeScript script through Vite, so it can use the same imports as the app: node scripts/run-ts.mjs scripts/x.ts
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
try {
  await server.ssrLoadModule(`/${process.argv[2]}`);
} finally {
  await server.close();
}
