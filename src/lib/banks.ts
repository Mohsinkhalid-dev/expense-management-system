/**
 * Registry of Pakistani banks for the credit-card module.
 * Logos: local `/banks/<code>.svg|png` (optional, user-provided) → free favicon services → monogram.
 */
export type Bank = {
  code: string;
  name: string;
  shortName: string;
  /** Primary website domain, used by favicon/logo services. */
  domain: string | null;
  /** Brand colour used for the monogram fallback and card tile accent. */
  color: string;
};

export const BANKS: Bank[] = [
  {
    code: "alfalah",
    name: "Bank Alfalah",
    shortName: "Alfalah",
    domain: "bankalfalah.com",
    color: "#C8102E",
  },
  {
    code: "faysal",
    name: "Faysal Bank",
    shortName: "Faysal",
    domain: "faysalbank.com",
    color: "#0E4C92",
  },
  {
    code: "bop",
    name: "The Bank of Punjab",
    shortName: "BOP",
    domain: "bop.com.pk",
    color: "#1A5632",
  },
  {
    code: "js",
    name: "JS Bank",
    shortName: "JS Bank",
    domain: "jsbl.com",
    color: "#0A2A66",
  },
  {
    code: "ubl",
    name: "United Bank Limited",
    shortName: "UBL",
    domain: "ubldigital.com",
    color: "#003B71",
  },
  {
    code: "meezan",
    name: "Meezan Bank",
    shortName: "Meezan",
    domain: "meezanbank.com",
    color: "#5B2C83",
  },
  {
    code: "hbl",
    name: "Habib Bank Limited",
    shortName: "HBL",
    domain: "hbl.com",
    color: "#00793F",
  },
  {
    code: "mcb",
    name: "MCB Bank",
    shortName: "MCB",
    domain: "mcb.com.pk",
    color: "#1B5E20",
  },
  {
    code: "abl",
    name: "Allied Bank",
    shortName: "ABL",
    domain: "abl.com",
    color: "#0033A0",
  },
  {
    code: "askari",
    name: "Askari Bank",
    shortName: "Askari",
    domain: "askaribank.com",
    color: "#1E3A8A",
  },
  {
    code: "nbp",
    name: "National Bank of Pakistan",
    shortName: "NBP",
    domain: "nbp.com.pk",
    color: "#006B3F",
  },
  {
    code: "scb",
    name: "Standard Chartered Pakistan",
    shortName: "SCB",
    domain: "sc.com",
    color: "#0072AA",
  },
  {
    code: "soneri",
    name: "Soneri Bank",
    shortName: "Soneri",
    domain: "soneribank.com",
    color: "#C41E3A",
  },
  {
    code: "bankislami",
    name: "BankIslami",
    shortName: "BankIslami",
    domain: "bankislami.com.pk",
    color: "#007A5E",
  },
  {
    code: "dib",
    name: "Dubai Islamic Bank Pakistan",
    shortName: "DIB",
    domain: "dibpak.com",
    color: "#1B6B3A",
  },
  {
    code: "habibmetro",
    name: "Habib Metropolitan Bank",
    shortName: "HabibMetro",
    domain: "habibmetro.com",
    color: "#1F4E79",
  },
  {
    code: "albaraka",
    name: "Al Baraka Bank",
    shortName: "Al Baraka",
    domain: "albaraka.com.pk",
    color: "#7A1F2B",
  },
];

/** Not selectable; what getBank() returns for a code that is no longer in the registry. */
const UNKNOWN_BANK: Bank = {
  code: "other",
  name: "Other bank",
  shortName: "Other",
  domain: null,
  color: "#475569",
};

/**
 * Lenders whose logo ships in public/banks/<code>.png: banks whose domains return nothing from the
 * favicon services (Google and DuckDuckGo both 404 for bankalfalah.com and ubldigital.com) and the
 * installment stores, so a loan card never depends on a third-party image for them.
 */
const BUNDLED_LOGO_CODES = new Set([
  "alfalah",
  "ubl",
  "afzal-electronics",
  "naeem-electronics",
  "qistbazaar",
  "kistpay",
]);

export const BANK_CODES = BANKS.map((b) => b.code) as [string, ...string[]];

/** Installment stores / buy-now-pay-later providers a loan of type "other" can come from. */
export const INSTALLMENT_PROVIDERS: Bank[] = [
  {
    code: "afzal-electronics",
    name: "Afzal Electronics",
    shortName: "Afzal",
    domain: "afzalelectronics.com",
    color: "#B91C1C",
  },
  {
    code: "naeem-electronics",
    name: "Naeem Electronics",
    shortName: "Naeem",
    domain: "naeemelectronics.com",
    color: "#1D4ED8",
  },
  {
    code: "qistbazaar",
    name: "QistBazaar",
    shortName: "Qist",
    domain: "qistbazaar.pk",
    color: "#0F766E",
  },
  {
    code: "kistpay",
    name: "KistPay",
    shortName: "Kist",
    domain: "kistpay.com",
    color: "#7C3AED",
  },
  {
    code: "ruba-digital",
    name: "Ruba Digital",
    shortName: "Ruba",
    domain: "rubadigital.com",
    color: "#C2410C",
  },
];

/** Every code a loan's lender can carry: banks and installment providers. */
export const LENDER_CODES = [
  ...BANK_CODES,
  ...INSTALLMENT_PROVIDERS.map((p) => p.code),
] as [string, ...string[]];

/** Lender whose display name matches the typed text (case/whitespace-insensitive), if any. */
export function findLenderByName(
  name: string,
  among: Bank[] = [...BANKS, ...INSTALLMENT_PROVIDERS],
): Bank | undefined {
  const key = name.trim().toLowerCase();
  if (!key) return undefined;
  return among.find(
    (b) => b.name.toLowerCase() === key || b.shortName.toLowerCase() === key,
  );
}

export function getBank(code: string): Bank {
  return (
    BANKS.find((b) => b.code === code) ??
    INSTALLMENT_PROVIDERS.find((p) => p.code === code) ??
    UNKNOWN_BANK
  );
}

/** Codes with a logo file in public/banks (NEXT_PUBLIC_LOCAL_BANK_LOGOS="hbl,meezan" or "*"). */
function hasLocalLogo(code: string): boolean {
  if (BUNDLED_LOGO_CODES.has(code)) return true;
  const list = process.env.NEXT_PUBLIC_LOCAL_BANK_LOGOS?.trim();
  if (!list) return false;
  return (
    list === "*" ||
    list
      .split(",")
      .map((s) => s.trim())
      .includes(code)
  );
}

/** Ordered list of logo URLs to try before falling back to the monogram. */
export function bankLogoSources(bank: Bank): string[] {
  const sources = hasLocalLogo(bank.code)
    ? [`/banks/${bank.code}.png`, `/banks/${bank.code}.svg`]
    : [];
  if (bank.domain) {
    const token = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN;
    if (token)
      sources.push(
        `https://img.logo.dev/${bank.domain}?token=${token}&size=128&format=png`,
      );
    sources.push(
      `https://www.google.com/s2/favicons?domain=${bank.domain}&sz=128`,
    );
    sources.push(`https://icons.duckduckgo.com/ip3/${bank.domain}.ico`);
  }
  return sources;
}

export function bankMonogram(bank: Bank): string {
  if (bank.code === "other") return "?";
  const words = bank.shortName.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}
