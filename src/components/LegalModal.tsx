"use client";

import { X } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import type { LegalDocType } from "@/lib/types";

interface LegalModalProps {
  doc: LegalDocType | null;
  onClose: () => void;
}

export function LegalModal({ doc, onClose }: LegalModalProps) {
  if (!doc) return null;

  const titles: Record<LegalDocType, string> = {
    terms: "Terms & Conditions",
    privacy: "Privacy Policy",
    refund: "Refund Policy",
    contact: "Contact Us",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-[#0F1525] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close legal dialog"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="mb-4 font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
          {titles[doc]}
        </h2>

        <div className="space-y-3 text-sm leading-relaxed text-slate-300">
          {doc === "terms" && (
            <>
              <p>
                Welcome to <strong>{APP_CONFIG.name}</strong>. By creating an account
                or participating on the leaderboard, you agree to these Terms &amp;
                Conditions.
              </p>
              <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-amber-200">
                <strong>Entertainment Only — Zero Cash Value:</strong> All credits
                purchased or earned on {APP_CONFIG.name} are strictly virtual
                entertainment items used solely for leaderboard ranking, badges, and
                social display. Credits have <strong>zero cash value</strong>, cannot
                be redeemed for money or prizes, and are <strong>non-refundable</strong>.
              </p>
              <p>
                Usernames and Royal Decree quotes are subject to automated profanity
                filtering. {APP_CONFIG.companyName} reserves the right to moderate or
                remove offensive content.
              </p>
            </>
          )}

          {doc === "privacy" && (
            <>
              <p>
                {APP_CONFIG.name} collects only the information needed to display your
                public leaderboard profile (username, country flag, credit balance,
                badges, and Royal Decree) and manage your session.
              </p>
              <p>
                In prototype mode without a connected Supabase backend, your account
                and leaderboard progress are stored locally in your browser&apos;s
                localStorage.
              </p>
            </>
          )}

          {doc === "refund" && (
            <>
              <p>
                All virtual credit purchases on {APP_CONFIG.name} are{" "}
                <strong>final and non-refundable</strong> once credited to your
                leaderboard profile, as digital ranking updates are delivered
                instantly.
              </p>
              <p>
                In the current prototype mode, top-ups are simulated (&ldquo;Instant
                Test Top-Up&rdquo;) and no real payment is charged.
              </p>
            </>
          )}

          {doc === "contact" && (
            <>
              <p>
                Have questions, feedback, or partnership inquiries for{" "}
                {APP_CONFIG.name}?
              </p>
              <p className="rounded-xl border border-white/10 bg-slate-900/80 p-3 font-mono text-xs text-amber-300">
                Email: {APP_CONFIG.supportEmail}
              </p>
              <p className="text-xs text-slate-400">
                Operated by {APP_CONFIG.companyName}.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
