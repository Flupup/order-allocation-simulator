// Runs every check. The build comes first because the browser tests need it.
import { spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";

const STAGES = [
  { build: "npm run build" },
  {
    "type check": "npm run typecheck",
    lint: "npm run lint",
    tests: "npm test",
    "results document": "npm run results:check",
    "README and UAT": "npm run documents:check",
    "overview figures": "npm run overview:check",
  },
  // On their own, because they wait for things to appear and a busy computer makes them wait too long.
  { "browser tests": "npm run test:e2e" },
];

const run = (name, command) =>
  new Promise((resolve) => {
    const started = Date.now();
    let output = "";
    const child = spawn(command, { shell: true });
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => {
      const passed = code === 0;
      console.log(`${passed ? "PASS" : "FAIL"}  ${name}, ${((Date.now() - started) / 1000).toFixed(1)} s`);
      const summary = stripVTControlCharacters(output).match(/^.*\b\d+ passed\b.*$/gm);
      if (!passed) console.log(output);
      else if (summary) console.log(summary.map((line) => `      ${line.trim()}`).join("\n"));
      resolve(passed);
    });
  });

for (const stage of STAGES) {
  const passed = await Promise.all(Object.entries(stage).map(([name, command]) => run(name, command)));
  if (passed.includes(false)) process.exit(1);
}
console.log("All checks passed");
