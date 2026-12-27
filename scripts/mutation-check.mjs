// Breaks one business rule at a time, in memory only, and expects the test suite to notice.
import { startVitest } from "vitest/node";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MUTANTS } from "./mutants.mjs";

const self = fileURLToPath(import.meta.url);

if (process.env.MUTANT) await runMutant(MUTANTS[Number(process.env.MUTANT)]);
else await runAll();

async function runMutant({ file, find, replace }) {
  let applied = false;
  const plugin = {
    name: "mutant",
    enforce: "pre",
    transform(code, id) {
      if (!id.replaceAll("\\", "/").endsWith(file)) return null;
      if (code.split(find).length !== 2) throw new Error(`"${find}" must occur exactly once in ${file}`);
      applied = true;
      return { code: code.replace(find, () => replace), map: null };
    },
  };
  const silent = { onInit() {} };
  const vitest = await startVitest(
    "test",
    ["tests/unit", "tests/golden", "tests/property"],
    { watch: false, reporters: [silent], maxWorkers: 2, fsModuleCache: false },
    { plugins: [plugin] },
  );
  const failed = [];
  const visit = (task) => {
    if (task.type === "test" && task.result().state === "failed") failed.push(task.name);
    for (const child of task.children ?? []) visit(child);
  };
  for (const module of vitest.state.getTestModules()) visit(module);
  await vitest.close();
  process.exitCode = 0;
  console.log(`RESULT ${JSON.stringify({ applied, failed: [...new Set(failed)] })}`);
}

async function runAll() {
  const results = await Promise.all(
    MUTANTS.map(
      (mutant, i) =>
        new Promise((resolve) => {
          const child = spawn(process.execPath, [self], { env: { ...process.env, MUTANT: String(i) } });
          let output = "";
          child.stdout.on("data", (chunk) => (output += chunk));
          child.stderr.on("data", (chunk) => (output += chunk));
          child.on("close", () => {
            const line = output.split("\n").find((l) => l.startsWith("RESULT "));
            resolve({ ...mutant, ...(line ? JSON.parse(line.slice(7)) : { error: output.slice(-800) }) });
          });
        }),
    ),
  );
  let ok = true;
  for (const { rule, applied, failed, error } of results) {
    const caught = applied && failed.length > 0;
    ok &&= caught;
    console.log(`${caught ? "CAUGHT " : "MISSED "} ${rule}`);
    for (const name of failed ?? []) console.log(`          ${name}`);
    if (error) console.log(error);
  }
  console.log(`${results.filter((r) => r.applied && r.failed.length).length} of ${results.length} broken rules caught`);
  process.exitCode = ok ? 0 : 1;
}
