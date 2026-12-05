import crypto from "crypto";
import { NextResponse } from "next/server";
import { APP_CONFIG, getTierForRank } from "@/lib/config";
import { logStructuredError } from "@/lib/errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`share-reward:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a few seconds before sharing again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    if (!userId) {
      return NextResponse.json({ error: "Sign in to claim share rewards." }, { status: 401 });
    }

    const reward = APP_CONFIG.shareRewardCredits;
    const admin = getSupabaseAdmin();

    if (admin) {
      const { data: profileRow } = await admin
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileRow) {
        const currentBadge = profileRow.badge ? String(profileRow.badge) : null;
        await admin.rpc("increment_user_credits", {
          p_user_id: userId,
          p_credits: reward,
          p_badge: currentBadge,
        });

        // Retire one dummy seed user if any remain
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

        const { data: allProfiles } = await admin
          .from("profiles")
          .select("id, credits")
          .order("credits", { ascending: false });

        const rank =
          (allProfiles ?? []).findIndex((p) => String(p.id) === userId) + 1 || 1;
        const tier = getTierForRank(rank);

        await admin.from("activity_events").insert({
          id: `act-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          username: String(profileRow.username ?? "Player"),
          country_code: String(profileRow.country_code ?? profileRow.country ?? "US"),
          credits_added: reward,
          new_rank: rank,
          tier_label: tier.shortLabel,
          mode: "rich",
          timestamp: Date.now(),
        });
      }
    }

    return NextResponse.json({ ok: true, creditsAdded: reward });
  } catch (err) {
    const refId = logStructuredError("POST /api/profile/share-reward", err);
    return NextResponse.json(
      { error: "Could not apply share reward.", refId },
      { status: 500 }
    );
  }
}
