import crypto from "crypto";
import { CURRENCIES, getPackPrice, getTierForRank } from "./config";
import { getSupabaseAdmin } from "./supabase-admin";
import type { CurrencyCode, PricingMode } from "./types";

export interface ServerOrder {
  id: string;
  referenceId: string;
  userId: string;
  packId: string;
  credits: number;
  mode: PricingMode;
  currency: CurrencyCode;
  amount: number;
  status: "pending" | "paid" | "failed" | "cancelled";
  provider: "sandbox" | "razorpay";
  providerOrderId?: string;
  createdAt: number;
}

// In-memory fallback stores for local/sandbox runs without SUPABASE_SERVICE_ROLE_KEY
const memoryOrders = new Map<string, ServerOrder>();
const memoryProcessedEvents = new Set<string>();

export function computeServerOrderQuote(params: {
  currency: CurrencyCode;
  packId: string;
  mode: PricingMode;
}) {
  const cfg = CURRENCIES[params.currency];
  const pack = cfg.packs.find((p) => p.id === params.packId);
  if (!pack) return null;
  const amount = getPackPrice(cfg, pack, params.mode);
  return {
    credits: pack.credits,
    amount,
    currency: params.currency,
    mode: params.mode,
    packId: pack.id,
  };
}

export async function createServerOrder(params: {
  userId: string;
  currency: CurrencyCode;
  packId: string;
  mode: PricingMode;
}): Promise<ServerOrder | null> {
  const quote = computeServerOrderQuote(params);
  if (!quote) return null;

  const id = `ord_${crypto.randomBytes(8).toString("hex")}`;
  const referenceId = `CB-ORD-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;

  let provider: "sandbox" | "razorpay" = "sandbox";
  let providerOrderId: string | undefined;

  const rzpKey = process.env.RAZORPAY_KEY_ID?.trim();
  const rzpSecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (rzpKey && rzpSecret) {
    try {
      const auth = Buffer.from(`${rzpKey}:${rzpSecret}`).toString("base64");
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(quote.amount * 100), // smallest currency unit
          currency: quote.currency,
          receipt: referenceId,
          notes: {
            crownboard_order_id: id,
            user_id: params.userId,
            pack_id: quote.packId,
            mode: quote.mode,
          },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { id?: string };
        if (data.id) {
          provider = "razorpay";
          providerOrderId = data.id;
        }
      }
    } catch {
      // Fall back to sandbox order if Razorpay API is unreachable
    }
  }

  const order: ServerOrder = {
    id,
    referenceId,
    userId: params.userId,
    packId: quote.packId,
    credits: quote.credits,
    mode: quote.mode,
    currency: quote.currency,
    amount: quote.amount,
    status: "pending",
    provider,
    providerOrderId,
    createdAt: Date.now(),
  };

  memoryOrders.set(order.id, order);

  const admin = getSupabaseAdmin();
  if (admin) {
    await admin.from("payment_orders").insert({
      id: order.id,
      reference_id: order.referenceId,
      user_id: order.userId,
      pack_id: order.packId,
      credits: order.credits,
      mode: order.mode,
      currency: order.currency,
      amount: order.amount,
      status: order.status,
      provider: order.provider,
      provider_order_id: order.providerOrderId ?? null,
      created_at: order.createdAt,
      updated_at: order.createdAt,
    });
  }

  return order;
}

/**
 * Constant-time HMAC-SHA256 verification of X-Razorpay-Signature against raw body.
 */
export function verifyRazorpaySignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const sigBuf = Buffer.from(signatureHeader.trim(), "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function fulfillOrderIdempotently(params: {
  eventId: string;
  orderId: string;
  providerPaymentId?: string;
}): Promise<
  | { status: "duplicate" }
  | { status: "not_found" }
  | { status: "paid"; credits: number; mode: PricingMode; userId: string }
> {
  if (memoryProcessedEvents.has(params.eventId)) {
    return { status: "duplicate" };
  }

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: existingEvent } = await admin
      .from("processed_webhook_events")
      .select("event_id")
      .eq("event_id", params.eventId)
      .maybeSingle();

    if (existingEvent) {
      memoryProcessedEvents.add(params.eventId);
      return { status: "duplicate" };
    }

    const { data: orderRow } = await admin
      .from("payment_orders")
      .select("*")
      .or(`id.eq.${params.orderId},provider_order_id.eq.${params.orderId}`)
      .maybeSingle();

    if (!orderRow) {
      return { status: "not_found" };
    }

    // Record idempotency key first
    const { error: insertEventErr } = await admin
      .from("processed_webhook_events")
      .insert({
        event_id: params.eventId,
        provider: "razorpay",
        order_id: String(orderRow.id),
        processed_at: Date.now(),
      });

    if (insertEventErr) {
      return { status: "duplicate" };
    }

    if (orderRow.status === "paid") {
      return { status: "duplicate" };
    }

    const credits = Number(orderRow.credits);
    const mode = orderRow.mode as PricingMode;
    const userId = String(orderRow.user_id);
    const badge = mode === "rich" ? "Full Price Flex" : "Budget Climber";

    await admin
      .from("payment_orders")
      .update({
        status: "paid",
        provider_payment_id: params.providerPaymentId ?? null,
        updated_at: Date.now(),
      })
      .eq("id", orderRow.id);

    const { data: profileRow } = await admin
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (profileRow) {
      const nextCredits = Number(profileRow.credits ?? 0) + credits;
      await admin
        .from("profiles")
        .update({
          credits: nextCredits,
          badge,
          updated_at: Date.now(),
        })
        .eq("id", userId);

      const { data: allProfiles } = await admin
        .from("profiles")
        .select("id, credits, updated_at")
        .order("credits", { ascending: false });

      const rank =
        (allProfiles ?? []).findIndex((p) => String(p.id) === userId) + 1 || 1;
      const tier = getTierForRank(rank);

      await admin.from("activity_events").insert({
        id: `act-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        username: String(profileRow.username),
        country: String(profileRow.country ?? "US"),
        credits_added: credits,
        new_rank: rank,
        tier_label: tier.shortLabel,
        mode,
        timestamp: Date.now(),
      });
    }

    memoryProcessedEvents.add(params.eventId);
    return { status: "paid", credits, mode, userId };
  }

  // Fallback in-memory fulfillment for local/sandbox testing without service role key
  const order =
    memoryOrders.get(params.orderId) ??
    Array.from(memoryOrders.values()).find(
      (o) => o.providerOrderId === params.orderId
    );

  if (!order) {
    return { status: "not_found" };
  }
  if (order.status === "paid") {
    memoryProcessedEvents.add(params.eventId);
    return { status: "duplicate" };
  }

  order.status = "paid";
  memoryOrders.set(order.id, order);
  memoryProcessedEvents.add(params.eventId);

  return {
    status: "paid",
    credits: order.credits,
    mode: order.mode,
    userId: order.userId,
  };
}

export async function markOrderStatus(
  orderId: string,
  status: "failed" | "cancelled"
): Promise<void> {
  const mem = memoryOrders.get(orderId);
  if (mem) {
    mem.status = status;
    memoryOrders.set(orderId, mem);
  }
  const admin = getSupabaseAdmin();
  if (admin) {
    await admin
      .from("payment_orders")
      .update({ status, updated_at: Date.now() })
      .or(`id.eq.${orderId},provider_order_id.eq.${orderId}`);
  }
}
