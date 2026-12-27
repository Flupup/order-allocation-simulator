// Calculates the Overview page's figures and picture before the build, so that page needs no simulation to open.
import { readFileSync, writeFileSync } from "node:fs";
import initSqlJs from "sql.js";
import { overviewData } from "../src/reporting/overview";
import { stillData } from "../src/ui/still";

const files = {
  "src/ui/overview.generated.json": overviewData(await initSqlJs()),
  "src/ui/still.generated.json": stillData(),
};
for (const [file, data] of Object.entries(files)) {
  const text = JSON.stringify(data, null, 2) + "\n";
  if (!process.argv.includes("--check")) {
    writeFileSync(file, text);
    console.log(`${file} written`);
  } else if (readFileSync(file, "utf8") !== text) {
    throw new Error(`${file} is out of date. Run npm run overview`);
  } else {
    console.log(`${file} matches the current output`);
  }
}
