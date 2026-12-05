import { NextResponse } from "next/server";
import { logStructuredError } from "@/lib/errors";
import { createServerOrder, getPaymentMode } from "@/lib/payment-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { validatePackSelection } from "@/lib/validation";

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`create-order:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a few seconds." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required before creating an order." },
        { status: 401 }
      );
    }

    const validated = validatePackSelection({
      currency: body.currency,
      packId: body.packId,
      mode: body.mode,
    });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const order = await createServerOrder({
      userId,
      currency: validated.currency,
      packId: validated.packId,
      mode: validated.mode,
    });

    if (!order) {
      return NextResponse.json(
        { error: "Unable to create order for the selected pack." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      orderId: order.id,
      referenceId: order.referenceId,
      amount: order.amount,
      currency: order.currency,
      credits: order.credits,
      mode: order.mode,
      provider: order.provider,
      paymentMode: getPaymentMode(),
      providerOrderId: order.providerOrderId ?? null,
      razorpayKeyId:
        order.provider === "razorpay"
          ? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ?? null
          : null,
    });
  } catch (err) {
    const refId = logStructuredError("POST /api/payments/create-order", err);
    return NextResponse.json(
      { error: "Could not initialize checkout order.", refId },
      { status: 500 }
    );
  }
}
