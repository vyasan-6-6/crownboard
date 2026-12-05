import type { CountryCode, CurrencyCode, TierId } from "./types";

/**
 * Edit APP_CONFIG.name to rebrand the entire app in one place.
 */
export const APP_CONFIG = {
  name: "CrownBoard",
  tagline: "Claim your spot on the live global prestige leaderboard.",
  supportEmail: "hello@crownboard.example",
  companyName: "CrownBoard Entertainment",
} as const;

export const COUNTRIES: Record<
  CountryCode,
  { name: string; flag: string; defaultCurrency: CurrencyCode }
> = {
  US: { name: "United States", flag: "🇺🇸", defaultCurrency: "USD" },
  IN: { name: "India", flag: "🇮🇳", defaultCurrency: "INR" },
  CA: { name: "Canada", flag: "🇨🇦", defaultCurrency: "CAD" },
  AE: { name: "UAE", flag: "🇦🇪", defaultCurrency: "AED" },
};

export interface CreditPack {
  id: string;
  credits: number;
  label: string;
  /** Optional custom price overrides (e.g. India ₹20 starter pack) */
  customRichPrice?: number;
  customPoorPrice?: number;
  popular?: boolean;
}

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  flag: string;
  richRate: number; // Standard full price per 1 credit
  poorRate: number; // 50% off per 1 credit
  packs: CreditPack[];
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: "USD",
    symbol: "$",
    label: "USD ($)",
    flag: "🇺🇸",
    richRate: 2,
    poorRate: 1,
    packs: [
      { id: "usd-1", credits: 1, label: "1 Credit" },
      { id: "usd-5", credits: 5, label: "5 Credits" },
      { id: "usd-10", credits: 10, label: "10 Credits", popular: true },
      { id: "usd-25", credits: 25, label: "25 Credits" },
      { id: "usd-50", credits: 50, label: "50 Credits" },
    ],
  },
  CAD: {
    code: "CAD",
    symbol: "CA$",
    label: "CAD (CA$)",
    flag: "🇨🇦",
    richRate: 3,
    poorRate: 1.5,
    packs: [
      { id: "cad-1", credits: 1, label: "1 Credit" },
      { id: "cad-5", credits: 5, label: "5 Credits" },
      { id: "cad-10", credits: 10, label: "10 Credits", popular: true },
      { id: "cad-25", credits: 25, label: "25 Credits" },
      { id: "cad-50", credits: 50, label: "50 Credits" },
    ],
  },
  INR: {
    code: "INR",
    symbol: "₹",
    label: "INR (₹)",
    flag: "🇮🇳",
    richRate: 50,
    poorRate: 25,
    packs: [
      {
        id: "inr-starter",
        credits: 1,
        label: "1 Credit Starter",
        customRichPrice: 40,
        customPoorPrice: 20,
      },
      { id: "inr-5", credits: 5, label: "5 Credits" },
      { id: "inr-10", credits: 10, label: "10 Credits", popular: true },
      { id: "inr-25", credits: 25, label: "25 Credits" },
      { id: "inr-50", credits: 50, label: "50 Credits" },
    ],
  },
  AED: {
    code: "AED",
    symbol: "AED ",
    label: "AED (AED)",
    flag: "🇦🇪",
    richRate: 7,
    poorRate: 3.5,
    packs: [
      { id: "aed-1", credits: 1, label: "1 Credit" },
      { id: "aed-5", credits: 5, label: "5 Credits" },
      { id: "aed-10", credits: 10, label: "10 Credits", popular: true },
      { id: "aed-25", credits: 25, label: "25 Credits" },
      { id: "aed-50", credits: 50, label: "50 Credits" },
    ],
  },
};

export function getPackPrice(
  currency: CurrencyConfig,
  pack: CreditPack,
  mode: "poor" | "rich"
): number {
  if (mode === "poor" && pack.customPoorPrice !== undefined) {
    return pack.customPoorPrice;
  }
  if (mode === "rich" && pack.customRichPrice !== undefined) {
    return pack.customRichPrice;
  }
  const rate = mode === "poor" ? currency.poorRate : currency.richRate;
  return Number((pack.credits * rate).toFixed(2));
}

export function formatCurrencyAmount(
  currency: CurrencyConfig,
  amount: number
): string {
  const formatted = Number.isInteger(amount)
    ? amount.toLocaleString()
    : amount.toFixed(2);
  return `${currency.symbol}${formatted}`;
}

export function getTierForRank(rank: number): {
  id: TierId;
  label: string;
  shortLabel: string;
} {
  if (rank === 1) {
    return { id: "crown", label: "The Crown", shortLabel: "Crown" };
  }
  if (rank <= 3) {
    return { id: "platinum", label: "Platinum", shortLabel: "Platinum" };
  }
  if (rank <= 6) {
    return { id: "emerald", label: "Emerald", shortLabel: "Emerald" };
  }
  if (rank <= 11) {
    return { id: "bronze", label: "Bronze", shortLabel: "Bronze" };
  }
  return { id: "contender", label: "The Contenders", shortLabel: "Contender" };
}

export function detectDefaultCurrency(): CurrencyCode {
  if (typeof window === "undefined") return "USD";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const lang = navigator.language || "";
    if (tz.includes("Kolkata") || tz.includes("Calcutta") || lang.endsWith("-IN")) {
      return "INR";
    }
    if (tz.includes("Dubai") || tz.includes("Abu_Dhabi") || lang.endsWith("-AE")) {
      return "AED";
    }
    if (
      tz.includes("Toronto") ||
      tz.includes("Vancouver") ||
      tz.includes("Montreal") ||
      lang.endsWith("-CA")
    ) {
      return "CAD";
    }
  } catch {
    // ignore detection errors
  }
  return "USD";
}
