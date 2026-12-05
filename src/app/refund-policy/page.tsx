import type { Metadata } from "next";
import { PolicyShell } from "@/components/PolicyShell";
import { APP_CONFIG } from "@/lib/config";

export const metadata: Metadata = {
  title: `No-Refund Policy — ${APP_CONFIG.name}`,
};

export default function RefundPolicyPage() {
  return (
    <PolicyShell title="No-Refund Policy">
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
        All credit top-ups on <strong>{APP_CONFIG.name}</strong> are digital
        entertainment purchases and are <strong>final and non-refundable</strong>{" "}
        once credits are added to your account.
      </div>

      <p>
        Because leaderboard credits and rank updates are delivered instantly
        upon payment confirmation, we cannot offer refunds, reversals, or
        exchanges for completed top-ups, including accidental purchases or mode
        selections (&ldquo;Poor Mode&rdquo; vs. &ldquo;Rich Mode&rdquo;).
      </p>

      <p>
        If a payment was deducted by your bank/payment provider but credits were
        not applied due to a technical error, please contact us with your Order
        Reference ID (e.g., <code>CB-ORD-...</code>) so we can investigate.
      </p>
    </PolicyShell>
  );
}
