import { NextResponse } from "next/server";
import { logStructuredError } from "@/lib/errors";
import {
  fulfillOrderIdempotently,
  markOrderStatus,
  verifyRazorpaySignature,
} from "@/lib/payment-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`webhook:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many webhook requests." },
      { status: 429 }
    );
  }

  // 1. Read raw body first before any JSON parsing
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";

  if (!webhookSecret) {
    logStructuredError(
      "POST /api/webhooks/razorpay",
      new Error("RAZORPAY_WEBHOOK_SECRET is not configured")
    );
    return NextResponse.json(
      { error: "Webhook verification is not configured." },
      { status: 500 }
    );
  }

  // 2. Constant-time HMAC-SHA256 verification
  if (!verifyRazorpaySignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            notes?: { crownboard_order_id?: string };
          };
        };
        order?: {
          entity?: {
            id?: string;
            notes?: { crownboard_order_id?: string };
          };
        };
      };
    };

    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const orderId =
      paymentEntity?.notes?.crownboard_order_id ??
      orderEntity?.notes?.crownboard_order_id ??
      paymentEntity?.order_id ??
      orderEntity?.id ??
      "";

    const eventId =
      req.headers.get("x-razorpay-event-id")?.trim() ||
      paymentEntity?.id ||
      "";

    if (!orderId || !eventId) {
      return NextResponse.json(
        { error: "Missing order or event identifier." },
        { status: 400 }
      );
    }

    if (
      payload.event === "payment.captured" ||
      payload.event === "order.paid"
    ) {
      const res = await fulfillOrderIdempotently({
        eventId,
        orderId,
        providerPaymentId: paymentEntity?.id,
      });

      if (res.status === "duplicate") {
        return NextResponse.json({ ok: true, duplicate: true });
      }
      if (res.status === "not_found") {
        return NextResponse.json(
          { error: "Order not found." },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true, status: "paid" });
    }

    if (payload.event === "payment.failed") {
      await markOrderStatus(orderId, "failed");
      return NextResponse.json({ ok: true, status: "failed" });
    }

    return NextResponse.json({ ok: true, ignored: true });
  } catch (err) {
    const refId = logStructuredError("POST /api/webhooks/razorpay", err);
    return NextResponse.json(
      { error: "Malformed webhook payload.", refId },
      { status: 400 }
    );
  }
}
