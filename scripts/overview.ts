// Calculates the Overview page's figures before the build, so that page needs no simulation to open.
import { readFileSync, writeFileSync } from "node:fs";
import initSqlJs from "sql.js";
import { overviewData } from "../src/reporting/overview";

const FILE = "src/ui/overview.generated.json";
const text = JSON.stringify(overviewData(await initSqlJs()), null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(FILE, "utf8") !== text) throw new Error(`${FILE} is out of date. Run npm run overview`);
  console.log(`${FILE} matches the current output`);
} else {
  writeFileSync(FILE, text);
  console.log(`${FILE} written`);
}
