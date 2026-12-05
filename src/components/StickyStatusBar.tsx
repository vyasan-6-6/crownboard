"use client";

import { ArrowUpRight, Crown, Share2, Sparkles } from "lucide-react";
import { getTierForRank } from "@/lib/config";
import type { LeaderboardUser } from "@/lib/types";

interface StickyStatusBarProps {
  users: LeaderboardUser[];
  currentUser: LeaderboardUser | null;
  onOpenAuth: () => void;
  onOpenCredits: () => void;
  onOpenShare: () => void;
}

export function StickyStatusBar({
  users,
  currentUser,
  onOpenAuth,
  onOpenCredits,
  onOpenShare,
}: StickyStatusBarProps) {
  if (!currentUser) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0B0F19]/95 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <Crown className="h-5 w-5 text-amber-400" />
            <span className="font-semibold text-white">
              Ready to claim your spot on the global board?
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:brightness-110"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Quick Guest Login
          </button>
        </div>
      </div>
    );
  }

  const rank = users.findIndex((u) => u.id === currentUser.id) + 1;
  const tier = getTierForRank(rank);

  // Compute nudge message
  let nudgeText = "";
  if (rank === 1) {
    const second = users[1];
    const lead = second ? currentUser.credits - second.credits : currentUser.credits;
    nudgeText = `You hold #1 The Crown! (${lead} credit${lead === 1 ? "" : "s"} ahead)`;
  } else if (rank > 11 && users[10]) {
    const needed = Math.max(1, users[10].credits - currentUser.credits + 1);
    nudgeText = `You are #${rank} — Add ${needed} credit${needed === 1 ? "" : "s"} to enter Bronze (#11)!`;
  } else if (rank > 6 && users[5]) {
    const needed = Math.max(1, users[5].credits - currentUser.credits + 1);
    nudgeText = `You are #${rank} (${tier.shortLabel}) — Add ${needed} credit${needed === 1 ? "" : "s"} for Emerald (#6)!`;
  } else if (rank > 3 && users[2]) {
    const needed = Math.max(1, users[2].credits - currentUser.credits + 1);
    nudgeText = `You are #${rank} (${tier.shortLabel}) — Add ${needed} credit${needed === 1 ? "" : "s"} for Platinum (#3)!`;
  } else if (users[0]) {
    const needed = Math.max(1, users[0].credits - currentUser.credits + 1);
    nudgeText = `You are #${rank} (${tier.shortLabel}) — Add ${needed} credit${needed === 1 ? "" : "s"} to steal the Crown!`;
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-amber-400/25 bg-[#0B0F19]/95 px-4 py-3 shadow-[0_-10px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 font-[family-name:var(--font-display)] text-sm font-extrabold text-amber-300">
            #{rank}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white sm:text-sm">
              {nudgeText}
            </div>
            <div className="text-[11px] text-slate-400">
              {currentUser.username} • {currentUser.credits.toLocaleString()} credits •{" "}
              {tier.label}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
          <button
            type="button"
            onClick={onOpenCredits}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:brightness-110"
          >
            Climb Now
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
