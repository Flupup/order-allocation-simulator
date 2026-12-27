import { useEffect, useState, useSyncExternalStore } from "react";
import type { Condition } from "../data/generate";
import type { ReportName, RowOf } from "../reporting/reports";
import type { ConditionResult } from "../reporting/run";
import type { Route } from "./route";
import type { Request, Response } from "./worker";

type Waiting = { resolve: (value: unknown) => void; reject: (error: Error) => void };

let worker: Worker | undefined;
let lastId = 0;
const waiting = new Map<number, Waiting>();
/** Answers never change, so each question is asked once. Failures are forgotten. */
const answers = new Map<string, Promise<unknown>>();

type Question = Request extends infer R ? (R extends Request ? Omit<R, "id"> : never) : never;

function ask(question: Question): Promise<unknown> {
  const key = JSON.stringify(question);
  const known = answers.get(key);
  if (known) return known;

  worker ??= startWorker();
  const id = ++lastId;
  const answer = new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
  answers.set(key, answer);
  answer.catch(() => answers.delete(key));
  worker.postMessage({ id, ...question });
  return answer;
}

/** Fetches the figures while the page itself is still on its way, instead of after it. */
export function prepare({ path, condition }: Route) {
  if (path === "warehouse" || path === "trace") void ask({ kind: "open", condition });
  if (path === "simulate" || path === "warehouse" || path === "trace") void ask({ kind: "simulate", condition });
}

function startWorker(): Worker {
  const started = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  started.onmessage = ({ data }: MessageEvent<Response>) => {
    const { resolve, reject } = waiting.get(data.id)!;
    waiting.delete(data.id);
    if ("error" in data) reject(new Error(data.error));
    else resolve(data.value);
  };
  started.onerror = () => {
    for (const { reject } of waiting.values()) reject(new Error("The calculation could not start."));
    waiting.clear();
    worker = undefined;
  };
  return started;
}

export type Loaded<T> = { status: "loading" } | { status: "ready"; value: T } | { status: "failed"; retry: () => void };

/** Trying again is for the whole page: one lost file usually makes several answers fail. */
let attempts = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const retry = () => {
  attempts++;
  listeners.forEach((listener) => listener());
};

function useAnswer<T>(question: Question): Loaded<T> {
  const key = JSON.stringify(question);
  const attempt = useSyncExternalStore(subscribe, () => attempts);
  const [state, setState] = useState<{ key: string; attempt: number; loaded: Loaded<T> } | null>(null);

  useEffect(() => {
    let current = true;
    const show = (loaded: Loaded<T>) => current && setState({ key, attempt, loaded });
    ask(JSON.parse(key) as Question).then(
      (value) => show({ status: "ready", value: value as T }),
      (reason: unknown) => {
        console.error("The calculation failed:", reason);
        show({ status: "failed", retry });
      },
    );
    return () => {
      current = false;
    };
  }, [key, attempt]);

  const isCurrent = state?.key === key && (state.attempt === attempt || state.loaded.status === "ready");
  return isCurrent ? state.loaded : { status: "loading" };
}

export const useSimulation = (condition: Condition) => useAnswer<ConditionResult>({ kind: "simulate", condition });

export const useReport = <Name extends ReportName>(condition: Condition, name: Name, params?: Record<string, string>) =>
  useAnswer<RowOf<Name>[]>({ kind: "report", condition, name, ...(params && { params }) });
