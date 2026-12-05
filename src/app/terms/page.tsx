import type { Metadata } from "next";
import { PolicyShell } from "@/components/PolicyShell";
import { APP_CONFIG } from "@/lib/config";

export const metadata: Metadata = {
  title: `Terms & Conditions — ${APP_CONFIG.name}`,
};

export default function TermsPage() {
  return (
    <PolicyShell title="Terms & Conditions">
      <p>
        Welcome to <strong>{APP_CONFIG.name}</strong>. By creating an account,
        signing in as a guest, or purchasing virtual credits, you agree to these
        Terms &amp; Conditions.
      </p>

      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
        <strong>Digital Entertainment Points Only — Zero Cash Value:</strong>{" "}
        Credits on {APP_CONFIG.name} are strictly virtual entertainment points
        used solely for public leaderboard placement, tier badges, and social
        display. Credits carry <strong>zero real-world monetary value</strong>,
        cannot be cashed out, withdrawn, exchanged, or transferred to other
        accounts, and ranking #1 (&ldquo;The Crown&rdquo;) is purely for
        entertainment.
      </div>

      <h2 className="pt-2 text-base font-bold text-white">
        1. Acceptable Use &amp; Content Moderation
      </h2>
      <p>
        Usernames and Royal Decree quotes are publicly visible on the global
        leaderboard. Automated profanity and script-injection filters are
        enforced. {APP_CONFIG.companyName} may modify or remove offensive
        profiles without notice.
      </p>

      <h2 className="pt-2 text-base font-bold text-white">
        2. Pricing Modes &amp; Finality
      </h2>
      <p>
        Both &ldquo;Poor Mode&rdquo; and &ldquo;Rich Mode&rdquo; grant the exact
        same leaderboard credits; the difference is purely cosmetic (profile
        badge). All completed credit top-ups are final and non-refundable.
      </p>
    </PolicyShell>
  );
}
