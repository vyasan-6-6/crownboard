"use client";

import { Crown, Globe, LogIn, LogOut, Plus, Share2, Sparkles } from "lucide-react";
import { APP_CONFIG, COUNTRIES, CURRENCIES } from "@/lib/config";
import type { CurrencyCode, LeaderboardUser } from "@/lib/types";

interface NavbarProps {
  currency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  currentUser: LeaderboardUser | null;
  currentRank: number | null;
  onOpenAuth: () => void;
  onOpenCredits: () => void;
  onOpenShare: () => void;
  onLogout: () => void;
}

export function Navbar({
  currency,
  onCurrencyChange,
  currentUser,
  currentRank,
  onOpenAuth,
  onOpenCredits,
  onOpenShare,
  onLogout,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0F19]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-600 shadow-lg shadow-amber-500/25">
            <Crown className="h-5 w-5 text-slate-950" strokeWidth={2.4} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-white sm:text-xl">
                {APP_CONFIG.name}
              </span>
              <span className="hidden rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300 sm:inline-flex">
                Live
              </span>
            </div>
            <p className="hidden text-xs text-slate-400 md:block">
              Global Prestige Leaderboard
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Currency Selector */}
          <label className="relative flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25">
            <Globe className="h-3.5 w-3.5 text-amber-400" />
            <select
              aria-label="Select currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="cursor-pointer bg-transparent pr-1 text-xs font-semibold text-slate-100 outline-none"
            >
              {Object.values(CURRENCIES).map((c) => (
                <option key={c.code} value={c.code} className="bg-slate-900 text-slate-100">
                  {c.flag} {c.label}
                </option>
              ))}
            </select>
          </label>

          {currentUser ? (
            <>
              <button
                type="button"
                onClick={onOpenShare}
                className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400/40 hover:bg-amber-400/10 hover:text-amber-200 sm:inline-flex"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share #{currentRank}
              </button>

              <button
                type="button"
                onClick={onOpenCredits}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/25 transition hover:brightness-110 active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.8} />
                Add Credits
              </button>

              <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-slate-900/70 px-2.5 py-1 sm:flex">
                <span className="text-sm">{COUNTRIES[currentUser.country].flag}</span>
                <span className="max-w-[96px] truncate text-xs font-semibold text-white">
                  {currentUser.username}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Sign out"
                  className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-white/30 hover:bg-white/10"
              >
                <LogIn className="h-3.5 w-3.5 text-amber-400" />
                Sign In / Guest
              </button>
              <button
                type="button"
                onClick={onOpenCredits}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/25 transition hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Climb Now
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
