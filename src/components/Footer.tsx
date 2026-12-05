"use client";

import { RotateCcw } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";
import type { LegalDocType } from "@/lib/types";

interface FooterProps {
  onOpenLegal: (doc: LegalDocType) => void;
  onResetDemo: () => void;
  usingSupabase: boolean;
}

export function Footer({
  onOpenLegal,
  onResetDemo,
  usingSupabase,
}: FooterProps) {
  return (
    <footer className="mt-16 border-t border-white/10 pb-24 pt-8 text-xs text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <span className="font-semibold text-slate-300">
            {APP_CONFIG.name} • Purely for entertainment (credits have zero cash value).
          </span>
          <span className="text-[11px] text-slate-500">
            Storage mode: {usingSupabase ? "Supabase Live DB" : "Local Demo Mode (localStorage)"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => onOpenLegal("terms")}
            className="transition hover:text-amber-300"
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal("privacy")}
            className="transition hover:text-amber-300"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal("refund")}
            className="transition hover:text-amber-300"
          >
            Refund Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal("contact")}
            className="transition hover:text-amber-300"
          >
            Contact
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            title="Reset demo leaderboard to initial 20 seeded users"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-slate-400 transition hover:border-white/25 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Demo
          </button>
        </div>
      </div>
    </footer>
  );
}
