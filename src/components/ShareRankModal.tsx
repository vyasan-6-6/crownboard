"use client";

import { useState } from "react";
import { Check, Copy, Crown, Share2, Sparkles, X } from "lucide-react";
import { APP_CONFIG, COUNTRIES, getTierForRank } from "@/lib/config";
import type { LeaderboardUser } from "@/lib/types";

interface ShareRankModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: LeaderboardUser | null;
  rank: number | null;
  onClaimShareReward: () => Promise<void>;
}

export function ShareRankModal({
  isOpen,
  onClose,
  user,
  rank,
  onClaimShareReward,
}: ShareRankModalProps) {
  const [copied, setCopied] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [sharesThisSession, setSharesThisSession] = useState(0);

  if (!isOpen || !user || !rank) return null;

  const tier = getTierForRank(rank);
  const flag = COUNTRIES[user.country].flag;
  const flexText =
    rank === 1
      ? `I just claimed #1 The Crown on ${APP_CONFIG.name} 👑 (${user.credits.toLocaleString()} credits) — "${user.royalDecree || "Bow before the board."}"`
      : `I'm ranked #${rank} (${tier.label}) on ${APP_CONFIG.name} ${flag} with ${user.credits.toLocaleString()} credits! Coming for #1 👑`;

  async function handleShareAndClaim() {
    if (claiming) return;
    setClaiming(true);
    try {
      try {
        if (navigator.share) {
          await navigator.share({
            title: `${APP_CONFIG.name} — Rank #${rank}`,
            text: flexText,
            url: window.location.origin,
          });
        } else {
          await navigator.clipboard.writeText(flexText);
        }
      } catch {
        // If native share is dismissed or clipboard fails, still copy fallback
        try {
          await navigator.clipboard.writeText(flexText);
        } catch {
          // ignore
        }
      }

      await onClaimShareReward();
      setSharesThisSession((n) => n + 1);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-[#0F1525] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close share modal"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center justify-between pr-8">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-amber-400" />
            <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
              Share My Rank
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
            <Sparkles className="h-3 w-3" />+{APP_CONFIG.shareRewardCredits} Credits / Share
          </span>
        </div>

        {/* Preview Flex Card */}
        <div className="mb-5 overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950 p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Crown className="h-4 w-4" />
              {APP_CONFIG.name}
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-white">
              {tier.label}
            </span>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <div>
              <div className="text-xs text-slate-400">Player</div>
              <div className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                {flag} {user.username}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Global Rank</div>
              <div className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-amber-300">
                #{rank}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-300">
            <span>{user.credits.toLocaleString()} Credits</span>
            {user.badge && (
              <span className="font-semibold text-amber-200">{user.badge}</span>
            )}
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-white/10 bg-slate-950/80 p-3 text-xs text-slate-300">
          {flexText}
        </div>

        <button
          type="button"
          disabled={claiming}
          onClick={handleShareAndClaim}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" />
              Shared! +{APP_CONFIG.shareRewardCredits} Credits Added
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              {claiming
                ? "Claiming +20 Credits..."
                : `Share & Claim +${APP_CONFIG.shareRewardCredits} Credits`}
            </>
          )}
        </button>

        {sharesThisSession > 0 && (
          <p className="mt-2.5 text-center text-[11px] font-semibold text-emerald-300">
            Shared {sharesThisSession} time{sharesThisSession === 1 ? "" : "s"} (+
            {(sharesThisSession * APP_CONFIG.shareRewardCredits).toLocaleString()} bonus
            credits earned!)
          </p>
        )}
      </div>
    </div>
  );
}
