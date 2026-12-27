import type { Database, SqlJsStatic } from "sql.js";
import { generateScenario, type Condition } from "../data/generate";
import { simulate } from "../engine/simulate";
import { POLICIES, type Scenario, type SimulationResult } from "../engine/types";
import { createDatabase } from "./database";

export interface ConditionResult {
  scenario: Scenario;
  results: SimulationResult[];
}

/** One condition, all four policies on the same orders. */
export function simulateCondition(condition: Condition, seed?: number): ConditionResult {
  const scenario = generateScenario(condition, seed);
  return { scenario, results: POLICIES.map((policy) => simulate(scenario, policy)) };
}

export type ConditionRun = ConditionResult & { db: Database };

/** The same, loaded into a database and ready to query. */
export function runCondition(sql: SqlJsStatic, condition: Condition, seed?: number): ConditionRun {
  const { scenario, results } = simulateCondition(condition, seed);
  return { scenario, results, db: createDatabase(sql, scenario, results) };
}
