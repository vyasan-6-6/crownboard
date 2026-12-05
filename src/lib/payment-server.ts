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

const memoryOrders = new Map<string, ServerOrder>();
const memoryProcessedEvents = new Set<string>();

export function getPaymentMode(): "simulated" | "test" | "live" {
  const raw = (process.env.PAYMENT_MODE ?? "simulated").trim().toLowerCase();
  if (raw === "live") return "live";
  if (raw === "test") return "test";
  return "simulated";
}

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

  const paymentMode = getPaymentMode();
  const rzpKey = process.env.RAZORPAY_KEY_ID?.trim();
  const rzpSecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (paymentMode !== "simulated" && rzpKey && rzpSecret) {
    try {
      const auth = Buffer.from(`${rzpKey}:${rzpSecret}`).toString("base64");
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(quote.amount * 100),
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
      // Fallback to sandbox order if Razorpay API is unreachable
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
    await admin.from("transactions").insert({
      id: order.id,
      user_id: order.userId,
      credits_added: order.credits,
      mode: order.mode,
      currency: order.currency,
      amount: order.amount,
      razorpay_order_id: order.providerOrderId ?? order.referenceId,
      razorpay_payment_id: null,
      status: order.status,
      created_at: order.createdAt,
    });
  }

  return order;
}

/**
 * Constant-time HMAC-SHA256 verification for Razorpay webhooks (rawBody)
 * or Checkout signature (orderId|paymentId).
 */
export function verifyRazorpaySignature(
  payload: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload, "utf8")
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
      .from("webhook_events")
      .select("event_id")
      .eq("event_id", params.eventId)
      .maybeSingle();

    if (existingEvent) {
      memoryProcessedEvents.add(params.eventId);
      return { status: "duplicate" };
    }

    const { data: txRow } = await admin
      .from("transactions")
      .select("*")
      .or(`id.eq.${params.orderId},razorpay_order_id.eq.${params.orderId}`)
      .maybeSingle();

    if (!txRow) {
      return { status: "not_found" };
    }

    const { error: insertEventErr } = await admin
      .from("webhook_events")
      .insert({
        event_id: params.eventId,
        created_at: Date.now(),
      });

    if (insertEventErr) {
      return { status: "duplicate" };
    }

    if (txRow.status === "paid") {
      return { status: "duplicate" };
    }

    const credits = Number(txRow.credits_added);
    const mode = txRow.mode as PricingMode;
    const userId = String(txRow.user_id);
    const badge = mode === "rich" ? "Full Price Flex" : "Budget Climber";

    await admin
      .from("transactions")
      .update({
        status: "paid",
        razorpay_payment_id: params.providerPaymentId ?? null,
      })
      .eq("id", txRow.id);

    // Atomic credit increment via RPC (falls back to direct update if RPC not yet created)
    const { data: rpcProfile, error: rpcErr } = await admin.rpc(
      "increment_user_credits",
      {
        p_user_id: userId,
        p_credits: credits,
        p_badge: badge,
      }
    );

    let username = "Player";
    let countryCode = "US";

    if (!rpcErr && rpcProfile) {
      const row = rpcProfile as Record<string, unknown>;
      username = String(row.username ?? "Player");
      countryCode = String(row.country_code ?? row.country ?? "US");
    } else {
      const { data: profileRow } = await admin
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (profileRow) {
        username = String(profileRow.username ?? "Player");
        countryCode = String(profileRow.country_code ?? profileRow.country ?? "US");
        await admin
          .from("profiles")
          .update({
            credits: Number(profileRow.credits ?? 0) + credits,
            badge,
            updated_at: Date.now(),
          })
          .eq("id", userId);
      }
    }

    const { data: allProfiles } = await admin
      .from("profiles")
      .select("id, credits")
      .order("credits", { ascending: false });

    const rank =
      (allProfiles ?? []).findIndex((p) => String(p.id) === userId) + 1 || 1;
    const tier = getTierForRank(rank);

    await admin.from("activity_events").insert({
      id: `act-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
      username,
      country_code: countryCode,
      credits_added: credits,
      new_rank: rank,
      tier_label: tier.shortLabel,
      mode,
      timestamp: Date.now(),
    });

    // Retire one dummy seed user so real players overwrite dummy data
    const { data: lowestSeed } = await admin
      .from("profiles")
      .select("id")
      .like("id", "seed-%")
      .order("credits", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lowestSeed?.id) {
      await admin.from("profiles").delete().eq("id", String(lowestSeed.id));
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
      .from("transactions")
      .update({ status })
      .or(`id.eq.${orderId},razorpay_order_id.eq.${orderId}`);
  }
}
