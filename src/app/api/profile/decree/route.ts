import { NextResponse } from "next/server";
import { logStructuredError } from "@/lib/errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { validateRoyalDecree } from "@/lib/validation";

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`decree:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before updating again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const decree = typeof body.decree === "string" ? body.decree : "";

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const check = validateRoyalDecree(decree);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (admin) {
      const { error } = await admin
        .from("profiles")
        .update({ royal_decree: check.value })
        .eq("id", userId);
      if (error) {
        logStructuredError("POST /api/profile/decree", error);
        return NextResponse.json(
          { error: "Could not save Royal Decree." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ ok: true, decree: check.value });
  } catch (err) {
    const refId = logStructuredError("POST /api/profile/decree", err);
    return NextResponse.json(
      { error: "Failed to update Royal Decree.", refId },
      { status: 500 }
    );
  }
}
