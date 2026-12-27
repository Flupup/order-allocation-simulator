// Breaks one business rule at a time, in memory only, and expects the test suite to notice.
import { startVitest } from "vitest/node";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MUTANTS } from "./mutants.mjs";

const self = fileURLToPath(import.meta.url);

/** Changes nothing. If this run fails, the suite is broken and no other result means anything. */
const CONTROL = { rule: "Control run without a change", file: "src/engine/simulate.ts", find: "scenario.days", replace: "scenario.days" };
const ALL = [CONTROL, ...MUTANTS];

if (process.env.MUTANT) await runMutant(ALL[Number(process.env.MUTANT)]);
else await runAll();

async function runMutant({ file, find, replace, tests = ["tests/unit", "tests/golden", "tests/property", "tests/sql"] }) {
  let applied = false;
  const plugin = {
    name: "mutant",
    enforce: "pre",
    transform(code, id) {
      if (!id.replaceAll("\\", "/").endsWith(file)) return null;
      if (!code.includes(find) || (find !== replace && code.split(find).length !== 2)) throw new Error(`"${find}" must occur exactly once in ${file}`);
      applied = true;
      return { code: code.replace(find, () => replace), map: null };
    },
  };
  const silent = { onInit() {} };
  const vitest = await startVitest(
    "test",
    tests,
    { watch: false, reporters: [silent], maxWorkers: 2, fsModuleCache: false },
    { plugins: [plugin] },
  );
  const failed = [];
  const timeouts = [];
  const visit = (task) => {
    if (task.type === "test" && task.result().state === "failed") {
      const timedOut = task.result().errors.some((e) => /timed out/i.test(e.message));
      (timedOut ? timeouts : failed).push(task.name);
    }
    for (const child of task.children ?? []) visit(child);
  };
  for (const module of vitest.state.getTestModules()) visit(module);
  await vitest.close();
  process.exitCode = 0;
  console.log(`RESULT ${JSON.stringify({ applied, failed: [...new Set(failed)], timeouts })}`);
}

async function runAll() {
  const results = [];
  const queue = [...ALL.entries()];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results[next[0]] = await runChild(...next);
  };
  await Promise.all(Array.from({ length: 7 }, worker));

  const [control, ...broken] = results;
  if (!control.applied || control.failed.length + control.timeouts.length > 0) {
    console.log("The control run failed, so the suite is not clean", control);
    process.exitCode = 1;
    return;
  }
  console.log("CLEAN   Control run without a change");
  let caughtCount = 0;
  for (const { rule, applied, failed = [], timeouts = [], error } of broken) {
    const caught = applied && failed.length > 0;
    if (caught) caughtCount++;
    console.log(`${caught ? "CAUGHT " : "MISSED "} ${rule}`);
    for (const name of failed) console.log(`          ${name}`);
    if (timeouts.length > 0) console.log(`          (timed out, not counted: ${timeouts.join(", ")})`);
    if (error) console.log(error);
  }
  console.log(`${caughtCount} of ${broken.length} broken rules caught`);
  process.exitCode = caughtCount === broken.length ? 0 : 1;
}

function runChild(index, mutant) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [self], { env: { ...process.env, MUTANT: String(index) } });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", () => {
      const line = output.split("\n").find((l) => l.startsWith("RESULT "));
      resolve({ ...mutant, ...(line ? JSON.parse(line.slice(7)) : { failed: [], timeouts: [], error: output.slice(-800) }) });
    });
  });
}
