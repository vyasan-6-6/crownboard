import type { Metadata } from "next";
import { PolicyShell } from "@/components/PolicyShell";
import { APP_CONFIG } from "@/lib/config";

export const metadata: Metadata = {
  title: `Privacy Policy — ${APP_CONFIG.name}`,
};

export default function PrivacyPage() {
  return (
    <PolicyShell title="Privacy Policy">
      <p>
        {APP_CONFIG.name} respects your privacy and collects only the minimum
        information required to run the live global leaderboard.
      </p>

      <h2 className="pt-2 text-base font-bold text-white">
        1. Data We Store
      </h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong>Account Identifiers:</strong> Your authentication ID and email
          address (when signing up with Email or Google OAuth).
        </li>
        <li>
          <strong>Public Profile:</strong> Your chosen display username, country
          preference/flag, credit balance, tier badge, and Royal Decree quote.
        </li>
        <li>
          <strong>Transaction History:</strong> Order reference IDs, pack
          selections, currency, amount, and payment status for fraud prevention
          and support.
        </li>
      </ul>

      <h2 className="pt-2 text-base font-bold text-white">
        2. Third-Party Auth &amp; Payment Providers
      </h2>
      <p>
        Authentication is handled by <strong>Supabase Auth</strong> (and{" "}
        <strong>Google OAuth</strong> if you choose Google Login). Card/UPI
        payment details are processed directly by <strong>Razorpay</strong>;{" "}
        {APP_CONFIG.name} never stores your raw card numbers or bank
        credentials.
      </p>
    </PolicyShell>
  );
}
