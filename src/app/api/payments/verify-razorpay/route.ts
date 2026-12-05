import { NextResponse } from "next/server";
import { logStructuredError } from "@/lib/errors";
import {
  fulfillOrderIdempotently,
  verifyRazorpaySignature,
} from "@/lib/payment-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`verify-rzp:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const razorpayOrderId =
      typeof body.razorpay_order_id === "string"
        ? body.razorpay_order_id.trim()
        : "";
    const razorpayPaymentId =
      typeof body.razorpay_payment_id === "string"
        ? body.razorpay_payment_id.trim()
        : "";
    const razorpaySignature =
      typeof body.razorpay_signature === "string"
        ? body.razorpay_signature.trim()
        : "";

    const secret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
    if (!secret) {
      return NextResponse.json(
        { error: "Razorpay verification secret is not configured." },
        { status: 500 }
      );
    }

    const signedPayload = `${razorpayOrderId}|${razorpayPaymentId}`;
    if (!verifyRazorpaySignature(signedPayload, razorpaySignature, secret)) {
      return NextResponse.json(
        { error: "Invalid payment signature." },
        { status: 401 }
      );
    }

    const res = await fulfillOrderIdempotently({
      eventId: razorpayPaymentId,
      orderId: razorpayOrderId,
      providerPaymentId: razorpayPaymentId,
    });

    if (res.status === "not_found") {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({
      status: res.status,
      credits: res.status === "paid" ? res.credits : undefined,
    });
  } catch (err) {
    const refId = logStructuredError("POST /api/payments/verify-razorpay", err);
    return NextResponse.json(
      { error: "Could not verify Razorpay payment.", refId },
      { status: 500 }
    );
  }
}
