"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useState } from "react";
import { Crown, Trophy, X } from "lucide-react";
import { ActivityTicker } from "@/components/ActivityTicker";
import { Footer } from "@/components/Footer";
import { LeaderboardTiers } from "@/components/LeaderboardTiers";
import { Navbar } from "@/components/Navbar";
import { StickyStatusBar } from "@/components/StickyStatusBar";
import { ToastBanner, type AppToast } from "@/components/ToastBanner";
import { APP_CONFIG, detectDefaultCurrency } from "@/lib/config";
import { createErrorRefId } from "@/lib/errors";
import { useCrownBoardStore } from "@/lib/store";
import type {
  CheckoutPayload,
  CountryCode,
  CurrencyCode,
  LegalDocType,
} from "@/lib/types";

function ModalSkeleton() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="h-72 w-full max-w-md animate-pulse rounded-3xl border border-white/10 bg-[#0F1525] p-6" />
    </div>
  );
}

const AuthModal = dynamic(
  () => import("@/components/AuthModal").then((m) => m.AuthModal),
  { ssr: false, loading: () => <ModalSkeleton /> }
);

const CreditModal = dynamic(
  () => import("@/components/CreditModal").then((m) => m.CreditModal),
  { ssr: false, loading: () => <ModalSkeleton /> }
);

const ShareRankModal = dynamic(
  () => import("@/components/ShareRankModal").then((m) => m.ShareRankModal),
  { ssr: false, loading: () => <ModalSkeleton /> }
);

const LegalModal = dynamic(
  () => import("@/components/LegalModal").then((m) => m.LegalModal),
  { ssr: false, loading: () => <ModalSkeleton /> }
);

const OAUTH_ERROR_MAP: Record<string, string> = {
  cancelled: "Google sign-in was cancelled or timed out. Please try again.",
  redirect_mismatch:
    "Google sign-in redirect URL mismatch. Please check Supabase URL Configuration.",
  missing_code: "Sign-in code was missing or expired. Please try again.",
  session_expired: "Your sign-in session expired. Please try signing in again.",
  oauth_failed: "Google sign-in could not be completed. Please try again.",
};

export default function HomePage() {
  const {
    users,
    currentUser,
    activities,
    usingSupabase,
    registerUser,
    loginUser,
    loginWithGoogle,
    guestQuickLogin,
    logout,
    processCreditTopUp,
    claimShareReward,
    updateRoyalDecree,
    resetDemo,
  } = useCrownBoardStore();

  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [authOpen, setAuthOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);
  const [takeoverBanner, setTakeoverBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<AppToast | null>(null);

  useEffect(() => {
    setCurrency(detectDefaultCurrency());
  }, []);

  // Handle OAuth callback error query params cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authErr = params.get("auth_error");
    if (authErr) {
      setToast({
        id: `oauth-${Date.now()}`,
        type: "error",
        message: OAUTH_ERROR_MAP[authErr] ?? OAUTH_ERROR_MAP.oauth_failed,
        refId: createErrorRefId(),
        onRetry: () => setAuthOpen(true),
      });
      params.delete("auth_error");
      const cleanUrl =
        window.location.pathname +
        (params.toString() ? `?${params.toString()}` : "");
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);

  const currentRank = currentUser
    ? users.findIndex((u) => u.id === currentUser.id) + 1
    : null;

  async function fireCrownConfetti() {
    const confetti = (await import("canvas-confetti")).default;
    confetti({
      particleCount: 110,
      spread: 80,
      origin: { y: 0.55 },
      colors: ["#FACC15", "#FDE047", "#F59E0B", "#FFFFFF", "#38BDF8"],
    });
    setTimeout(() => {
      confetti({
        particleCount: 70,
        angle: 60,
        spread: 60,
        origin: { x: 0 },
      });
      confetti({
        particleCount: 70,
        angle: 120,
        spread: 60,
        origin: { x: 1 },
      });
    }, 220);
  }

  async function handleCheckout(payload: CheckoutPayload) {
    const result = await processCreditTopUp(payload);
    if (!result) return;

    if (result.tookCrown) {
      void fireCrownConfetti();
      setTakeoverBanner(
        `👑 NEW RULER! ${currentUser?.username ?? "You"} just overtook #1 and claimed The Crown!`
      );
      setTimeout(() => setTakeoverBanner(null), 8000);
    } else {
      setToast({
        id: `climb-${Date.now()}`,
        type: "success",
        message: `+${payload.credits} credits added! You are now #${result.newRank} (${result.tierLabel}).`,
      });
      setTimeout(() => setToast(null), 4500);
    }
  }

  async function handleGuestLogin(country: CountryCode) {
    await guestQuickLogin(country);
  }

  async function handleShareReward() {
    const result = await claimShareReward();
    if (!result) return;

    if (result.tookCrown) {
      void fireCrownConfetti();
      setTakeoverBanner(
        `👑 NEW RULER! ${currentUser?.username ?? "You"} shared their rank and claimed #1 The Crown!`
      );
      setTimeout(() => setTakeoverBanner(null), 8000);
    } else {
      setToast({
        id: `share-${Date.now()}`,
        type: "success",
        message: `+${result.creditsAdded} share bonus credits! You are now #${result.newRank} (${result.tierLabel}).`,
      });
      setTimeout(() => setToast(null), 4500);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100">
      <Navbar
        currency={currency}
        onCurrencyChange={setCurrency}
        currentUser={currentUser}
        currentRank={currentRank}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCredits={() => setCreditOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onLogout={logout}
      />

      <ActivityTicker activities={activities} />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Crown Takeover Banner */}
      {takeoverBanner && (
        <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300/60 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/25 px-4 py-3 text-sm font-bold text-amber-100 shadow-lg shadow-amber-500/20">
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 shrink-0 text-amber-300" />
              <span>{takeoverBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setTakeoverBanner(null)}
              className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        {/* Hero Intro */}
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              Top 11 Prestige Tiers • {users.length} Ranked Players
            </div>
            <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Climb {APP_CONFIG.name}. Claim the Throne.
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-400">
              Add credits in{" "}
              <span className="font-semibold text-emerald-300">Poor Mode</span>{" "}
              (50% off) or{" "}
              <span className="font-semibold text-cyan-300">Rich Mode</span> (full
              price flex) to rise through Bronze, Emerald, Platinum, and take #1 The
              Crown.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {!currentUser && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
              >
                Guest Quick-Login
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreditOpen(true)}
              className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110"
            >
              Add Credits
            </button>
          </div>
        </div>

        <LeaderboardTiers
          users={users}
          currentUserId={currentUser?.id ?? null}
          onUpdateDecree={updateRoyalDecree}
        />
      </main>

      <Footer
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onResetDemo={resetDemo}
        usingSupabase={usingSupabase}
      />

      <StickyStatusBar
        users={users}
        currentUser={currentUser}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCredits={() => setCreditOpen(true)}
        onOpenShare={() => setShareOpen(true)}
      />

      {authOpen && (
        <Suspense fallback={<ModalSkeleton />}>
          <AuthModal
            isOpen={authOpen}
            onClose={() => setAuthOpen(false)}
            onRegister={registerUser}
            onLogin={loginUser}
            onGoogleLogin={loginWithGoogle}
            onGuestLogin={handleGuestLogin}
          />
        </Suspense>
      )}

      {creditOpen && (
        <Suspense fallback={<ModalSkeleton />}>
          <CreditModal
            isOpen={creditOpen}
            onClose={() => setCreditOpen(false)}
            currency={currency}
            userId={currentUser?.id ?? null}
            onRequireAuth={() => setAuthOpen(true)}
            onCheckout={handleCheckout}
          />
        </Suspense>
      )}

      {shareOpen && (
        <Suspense fallback={<ModalSkeleton />}>
          <ShareRankModal
            isOpen={shareOpen}
            onClose={() => setShareOpen(false)}
            user={currentUser}
            rank={currentRank}
            onClaimShareReward={handleShareReward}
          />
        </Suspense>
      )}

      {legalDoc && (
        <Suspense fallback={<ModalSkeleton />}>
          <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
        </Suspense>
      )}
    </div>
  );
}
