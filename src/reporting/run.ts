import type { Database, SqlJsStatic } from "sql.js";
import { generateScenario, type Condition } from "../data/generate";
import { simulate } from "../engine/simulate";
import { POLICIES, type Scenario, type SimulationResult } from "../engine/types";
import { createDatabase } from "./database";

export interface ConditionRun {
  scenario: Scenario;
  results: SimulationResult[];
  db: Database;
}

/** One condition, all four policies on the same orders, ready to query. */
export function runCondition(sql: SqlJsStatic, condition: Condition, seed?: number): ConditionRun {
  const scenario = generateScenario(condition, seed);
  const results = POLICIES.map((policy) => simulate(scenario, policy));
  return { scenario, results, db: createDatabase(sql, scenario, results) };
}
