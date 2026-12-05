import crypto from "crypto";
import { NextResponse } from "next/server";
import { logStructuredError } from "@/lib/errors";
import {
  fulfillOrderIdempotently,
  markOrderStatus,
} from "@/lib/payment-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`simulate-confirm:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    const outcome =
      typeof body.outcome === "string" ? body.outcome : "paid";

    if (!orderId) {
      return NextResponse.json(
        { error: "Missing orderId." },
        { status: 400 }
      );
    }

    if (outcome === "cancelled" || outcome === "failed") {
      await markOrderStatus(orderId, outcome);
      return NextResponse.json({ status: outcome, orderId });
    }

    const eventId =
      typeof body.eventId === "string" && body.eventId.trim()
        ? body.eventId.trim()
        : `sim_evt_${orderId}`;

    const result = await fulfillOrderIdempotently({
      eventId,
      orderId,
      providerPaymentId: `sim_pay_${crypto.randomBytes(4).toString("hex")}`,
    });

    if (result.status === "not_found") {
      return NextResponse.json(
        { error: "Order not found or expired." },
        { status: 404 }
      );
    }

    if (result.status === "duplicate") {
      return NextResponse.json({
        status: "duplicate",
        message: "Payment already processed.",
      });
    }

    return NextResponse.json({
      status: "paid",
      credits: result.credits,
      mode: result.mode,
      userId: result.userId,
    });
  } catch (err) {
    const refId = logStructuredError("POST /api/payments/simulate-confirm", err);
    return NextResponse.json(
      { error: "Simulated checkout failed.", refId },
      { status: 500 }
    );
  }
}
