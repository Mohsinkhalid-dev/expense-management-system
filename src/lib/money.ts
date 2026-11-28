export const CURRENCY_SYMBOL = "Rs";

const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatterWithDecimals = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Format a PKR amount: `Rs 1,250,000`. Decimals are shown only when present.
 * `signed` prefixes "+" for positives; negatives always carry "-".
 */
export function formatMoney(
  value: number | null | undefined,
  options: { signed?: boolean; compact?: boolean; symbol?: boolean } = {},
): string {
  const { signed = false, compact = false, symbol = true } = options;
  const n = Number(value ?? 0);
  const abs = Math.abs(n);
  let body: string;
  if (compact && abs >= 1_000_000) {
    body = `${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  } else if (compact && abs >= 100_000) {
    body = `${Math.round(abs / 1000)}K`;
  } else {
    body = Number.isInteger(abs) ? formatter.format(abs) : formatterWithDecimals.format(abs);
  }
  const sign = n < 0 ? "-" : signed && n > 0 ? "+" : "";
  return symbol ? `${sign}${CURRENCY_SYMBOL} ${body}` : `${sign}${body}`;
}

/** Parse user input like "1,25,000" or "Rs 30000" into a number (NaN when invalid). */
export function parseMoney(input: string | number): number {
  if (typeof input === "number") return input;
  const cleaned = input.replace(/[^\d.-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return Number.NaN;
  return Number(cleaned);
}

export function percentOf(amount: number, pct: number): number {
  return round2((amount * pct) / 100);
}

export function clampNonNegative(n: number): number {
  return n < 0 ? 0 : round2(n);
}

export function formatPercent(pct: number): string {
  return `${Number.isInteger(pct) ? pct : pct.toFixed(2).replace(/\.?0+$/, "")}%`;
}
