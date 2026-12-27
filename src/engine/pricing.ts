import type { Tier } from "./types";

const BASIS = 10_000;

export const TIER_DISCOUNT_BPS: Record<Tier, number> = { Key: 500, Standard: 200, Small: 0 };
export const VOLUME_DISCOUNT_BPS = 300;
export const VOLUME_THRESHOLD = 50;

/** Takes a discount off a whole-rupiah price and rounds half up, in integers only. */
export function discount(price: number, basisPoints: number): number {
  const scaled = price * (BASIS - basisPoints) + BASIS / 2;
  return (scaled - (scaled % BASIS)) / BASIS;
}

/** The volume discount looks at the ordered quantity, never the shipped one (decision D4). */
export function netUnitPrice(listPrice: number, tier: Tier, orderedQuantity: number): number {
  const tierPrice = discount(listPrice, TIER_DISCOUNT_BPS[tier]);
  return orderedQuantity >= VOLUME_THRESHOLD ? discount(tierPrice, VOLUME_DISCOUNT_BPS) : tierPrice;
}
