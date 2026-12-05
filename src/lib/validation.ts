import { CURRENCIES } from "./config";
import { checkProfanity } from "./profanity";
import type { CountryCode, CurrencyCode, PricingMode } from "./types";

const VALID_COUNTRIES = new Set<CountryCode>(["US", "IN", "CA", "AE"]);
const VALID_CURRENCIES = new Set<CurrencyCode>(["USD", "CAD", "INR", "AED"]);
const VALID_MODES = new Set<PricingMode>(["poor", "rich"]);

/**
 * Strips HTML tags, script payloads, and control characters from user input.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/<[^>]*>?/gm, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();
}

export function validateUsername(
  raw: string
): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = sanitizeText(raw).replace(/\s+/g, " ");
  if (cleaned.length < 2 || cleaned.length > 20) {
    return { ok: false, error: "Username must be 2–20 characters." };
  }
  if (!/^[a-zA-Z0-9_ .-]+$/.test(cleaned)) {
    return {
      ok: false,
      error: "Username can only contain letters, numbers, spaces, _ . -",
    };
  }
  const prof = checkProfanity(cleaned);
  if (!prof.clean) {
    return {
      ok: false,
      error: "Please choose a cleaner username (profanity filter triggered).",
    };
  }
  return { ok: true, value: cleaned };
}

export function validateRoyalDecree(
  raw: string
): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = sanitizeText(raw);
  if (cleaned.length > 100) {
    return {
      ok: false,
      error: "Royal Decree must be 100 characters or fewer.",
    };
  }
  const prof = checkProfanity(cleaned);
  if (!prof.clean) {
    return {
      ok: false,
      error: "Your Royal Decree contains blocked language. Keep it classy!",
    };
  }
  return { ok: true, value: cleaned };
}

export function validateCountry(raw: unknown): CountryCode {
  if (typeof raw === "string" && VALID_COUNTRIES.has(raw as CountryCode)) {
    return raw as CountryCode;
  }
  return "US";
}

export function validatePackSelection(params: {
  currency: unknown;
  packId: unknown;
  mode: unknown;
}):
  | {
      ok: true;
      currency: CurrencyCode;
      packId: string;
      mode: PricingMode;
    }
  | { ok: false; error: string } {
  if (
    typeof params.currency !== "string" ||
    !VALID_CURRENCIES.has(params.currency as CurrencyCode)
  ) {
    return { ok: false, error: "Unsupported currency selected." };
  }
  if (
    typeof params.mode !== "string" ||
    !VALID_MODES.has(params.mode as PricingMode)
  ) {
    return { ok: false, error: "Invalid pricing mode." };
  }
  const currency = params.currency as CurrencyCode;
  const packExists = CURRENCIES[currency].packs.some(
    (p) => p.id === params.packId
  );
  if (typeof params.packId !== "string" || !packExists) {
    return { ok: false, error: "Invalid credit pack selected." };
  }
  return {
    ok: true,
    currency,
    packId: params.packId,
    mode: params.mode as PricingMode,
  };
}
