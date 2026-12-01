/**
 * Client-side helpers for the card-number field. The full number is only ever used in the
 * browser to detect the network and validate the checksum; the server receives the last four
 * digits and the detected network, never the number itself.
 */
export const CARD_NETWORKS = ["visa", "mastercard", "other"] as const;
export type CardNetwork = (typeof CARD_NETWORKS)[number];

export const CARD_NETWORK_LABEL: Record<CardNetwork, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  other: "Card",
};

export function cardDigits(input: string): string {
  return input.replace(/\D/g, "").slice(0, 19);
}

/** "4111111111111111" → "4111 1111 1111 1111" */
export function formatCardNumber(input: string): string {
  return cardDigits(input).replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** Visa starts with 4; Mastercard with 51–55 or 2221–2720. Needs at least one digit to decide. */
export function detectCardNetwork(input: string): CardNetwork | null {
  const d = cardDigits(input);
  if (!d) return null;
  if (d.startsWith("4")) return "visa";
  if (/^5[1-5]/.test(d)) return "mastercard";
  if (d.length >= 4) {
    const prefix = Number(d.slice(0, 4));
    if (prefix >= 2221 && prefix <= 2720) return "mastercard";
  } else if (d.startsWith("2")) {
    return null;
  }
  return "other";
}

/** Luhn checksum, the same check every payment form does before submitting. */
export function isValidCardNumber(input: string): boolean {
  const d = cardDigits(input);
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export function lastFourOf(input: string): string {
  return cardDigits(input).slice(-4);
}

/**
 * What the card-number field accepts. Only the last four digits are ever stored, so four on
 * their own are enough; a full number is still run through Luhn so a mistyped or mispasted one
 * is caught. Anything in between is neither, and is rejected.
 */
export function isValidCardEntry(input: string): boolean {
  const d = cardDigits(input);
  return d.length === 4 || isValidCardNumber(d);
}
