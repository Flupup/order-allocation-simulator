/** Every number on screen goes through here, so it always has the same shape and a unit. */
export const number = (value: number) => value.toLocaleString("en-US");
export const cartons = (value: number) => `${number(value)} ${value === 1 ? "carton" : "cartons"}`;
export const rupiah = (value: number) => (value < 0 ? `-Rp ${number(-value)}` : `Rp ${number(value)}`);
/** Short, for comparing at a glance. The exact amount is always one click away. */
export const rupiahMillions = (value: number) =>
  `Rp ${(value / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} million`;
export const percent = (value: number) => `${(100 * value).toFixed(1)}%`;
export const metres = (value: number) => `${number(value)} m`;
export const kilometres = (value: number) => `${(value / 1000).toFixed(1)} km`;
export const nights = (value: number) => `${value.toFixed(1)} nights`;
