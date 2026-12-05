export type CountryCode = "US" | "IN" | "CA" | "AE";

export type CurrencyCode = "USD" | "CAD" | "INR" | "AED";

export type TierId = "crown" | "platinum" | "emerald" | "bronze" | "contender";

export type PricingMode = "poor" | "rich";

export type BadgeType = "Budget Climber" | "Full Price Flex" | null;

export interface LeaderboardUser {
  id: string;
  username: string;
  email?: string;
  country: CountryCode;
  credits: number;
  royalDecree: string;
  badge: BadgeType;
  avatarColor: string;
  avatarUrl?: string;
  isGuest?: boolean;
  updatedAt: number;
}

export interface ActivityEvent {
  id: string;
  username: string;
  country: CountryCode;
  creditsAdded: number;
  newRank: number;
  tierLabel: string;
  mode: PricingMode;
  timestamp: number;
}

export type LegalDocType = "terms" | "privacy" | "refund" | "contact";

/**
 * Webhook-ready checkout payload for future Stripe / Razorpay integration.
 */
export interface CheckoutPayload {
  userId: string;
  packId: string;
  credits: number;
  mode: PricingMode;
  currency: CurrencyCode;
  amountPaid: number;
  provider: "test-instant" | "stripe" | "razorpay";
}
