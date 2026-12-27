import { useSyncExternalStore } from "react";
import { CONDITIONS, type Condition } from "../data/generate";
import { POLICIES, type Policy } from "../engine/types";

/** Everything a visitor can choose lives in the address, so any view can be shared. */
export interface Route {
  path: string;
  condition: Condition;
  policy: Policy;
  order: string | null;
}

export function parseRoute(hash: string): Route {
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  const oneOf = <T extends string>(allowed: readonly T[], value: string | null, fallback: T) =>
    allowed.find((item) => item === value) ?? fallback;
  return {
    path,
    condition: oneOf(CONDITIONS, params.get("condition"), "peak"),
    policy: oneOf(POLICIES, params.get("policy"), "fcfs"),
    order: params.get("order"),
  };
}

export function hrefFor(path: string, choices: Partial<Omit<Route, "path">> = {}): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(choices)) if (value) params.set(name, value);
  const query = params.toString();
  return `#/${path}${query && `?${query}`}`;
}

/** A link that takes the choices along, so the week chosen on one page is the week shown on the next. */
export function hrefWithChoices(path: string): string {
  const query = window.location.hash.split("?")[1];
  return `#/${path}${query ? `?${query}` : ""}`;
}

/** Changes a choice without adding a step to the browser history. */
export function choose(route: Route, change: Partial<Route>) {
  const { path, ...choices } = { ...route, ...change };
  history.replaceState(null, "", hrefFor(path, choices));
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseRoute(hash);
}
