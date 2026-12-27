// Runs the browser tests in Firefox and WebKit (the engine of Safari). Both are kept inside node_modules.
import { spawnSync } from "node:child_process";

const env = { ...process.env, OTHER_BROWSERS: "1", PLAYWRIGHT_BROWSERS_PATH: "0" };
for (const command of ["npx playwright install firefox webkit", `npx playwright test ${process.argv.slice(2).join(" ")}`]) {
  const { status } = spawnSync(command, { shell: true, stdio: "inherit", env });
  if (status !== 0) process.exit(status ?? 1);
}
