import { RANKING } from "./policy";
import type { Policy, PricedLine } from "./types";

export interface OpenLine {
  line: PricedLine;
  /** Cartons ordered but not yet allocated. */
  open: number;
}

/** Splits one product's available stock over its open lines. Returns cartons per input line. */
export function allocate(available: number, openLines: OpenLine[], policy: Policy): number[] {
  return policy === "proportional" ? shareOut(available, openLines) : serveInTurn(available, openLines, policy);
}

function serveInTurn(available: number, openLines: OpenLine[], policy: Policy): number[] {
  const granted = openLines.map(() => 0);
  const queue = openLines.map((entry, index) => ({ ...entry, index }));
  queue.sort((a, b) => RANKING[policy](a.line, b.line));
  let left = available;
  for (const { open, index } of queue) {
    const quantity = Math.min(open, left);
    granted[index] = quantity;
    left -= quantity;
  }
  return granted;
}

/** Largest remainder method: round every share down, then hand out the leftover cartons one by one. */
function shareOut(available: number, openLines: OpenLine[]): number[] {
  const totalOpen = openLines.reduce((sum, { open }) => sum + open, 0);
  if (available >= totalOpen) return openLines.map(({ open }) => open);

  const shares = openLines.map(({ line, open }, index) => {
    const product = available * open;
    const remainder = product % totalOpen;
    return { line, index, remainder, quantity: (product - remainder) / totalOpen };
  });
  const leftover = available - shares.reduce((sum, { quantity }) => sum + quantity, 0);

  const granted = shares.map(({ quantity }) => quantity);
  shares.sort((a, b) => b.remainder - a.remainder || RANKING.proportional(a.line, b.line));
  for (const { index, quantity } of shares.slice(0, leftover)) granted[index] = quantity + 1;
  return granted;
}
