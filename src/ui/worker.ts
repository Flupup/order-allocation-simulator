import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";
import type { Condition } from "../data/generate";
import { createDatabase } from "../reporting/database";
import { REPORTS, runReport, type Report, type ReportName } from "../reporting/reports";
import { simulateCondition, type ConditionResult } from "../reporting/run";

/** Simulation and SQLite run here, so the page stays responsive. */
export type Request = { id: number; condition: Condition } & (
  | { kind: "simulate" }
  /** Opens the database ahead of the first report. */
  | { kind: "open" }
  | { kind: "report"; name: ReportName; params?: Record<string, string> }
);
export type Response = { id: number; value: unknown } | { id: number; error: string };

const results = new Map<Condition, ConditionResult>();
const databases = new Map<Condition, Database>();
let sql: Promise<SqlJsStatic> | undefined;

function simulated(condition: Condition): ConditionResult {
  let result = results.get(condition);
  if (!result) results.set(condition, (result = simulateCondition(condition)));
  return result;
}

/** Fetched here and not by the library, which remembers a failed download and would never try again. */
async function startSql(): Promise<SqlJsStatic> {
  const response = await fetch(wasmUrl);
  if (!response.ok) throw new Error(`The database file did not arrive (${response.status}).`);
  return initSqlJs({ wasmBinary: await response.arrayBuffer() });
}

async function database(condition: Condition): Promise<Database> {
  sql ??= startSql();
  try {
    const engine = await sql;
    let db = databases.get(condition);
    if (!db) {
      const { scenario, results } = simulated(condition);
      databases.set(condition, (db = createDatabase(engine, scenario, results)));
    }
    return db;
  } catch (error) {
    sql = undefined;
    throw error;
  }
}

async function answer(request: Request): Promise<unknown> {
  if (request.kind === "simulate") return simulated(request.condition);
  const db = await database(request.condition);
  if (request.kind === "open") return true;
  const params = Object.fromEntries(Object.entries(request.params ?? {}).map(([name, value]) => [`$${name}`, value]));
  return runReport(db, REPORTS[request.name] as Report<unknown>, params);
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const reply = (response: Response) => self.postMessage(response);
  answer(data).then(
    (value) => reply({ id: data.id, value }),
    (error: unknown) => reply({ id: data.id, error: error instanceof Error ? error.message : String(error) }),
  );
};
