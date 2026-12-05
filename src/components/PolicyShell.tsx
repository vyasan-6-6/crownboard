import Link from "next/link";
import { ArrowLeft, Crown } from "lucide-react";
import { APP_CONFIG } from "@/lib/config";

interface PolicyShellProps {
  title: string;
  updatedAt?: string;
  children: React.ReactNode;
}

export function PolicyShell({
  title,
  updatedAt = "December 2026",
  children,
}: PolicyShellProps) {
  return (
    <div className="min-h-screen bg-[#0B0F19] px-4 py-10 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/40 hover:text-amber-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Leaderboard
          </Link>

          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-amber-600">
              <Crown className="h-4 w-4 text-slate-950" />
            </div>
            <span className="font-[family-name:var(--font-display)] text-sm font-bold text-white">
              {APP_CONFIG.name}
            </span>
          </Link>
        </div>

        <article className="rounded-3xl border border-white/10 bg-[#0F1525] p-6 shadow-2xl sm:p-8">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-xs text-slate-500">Last updated: {updatedAt}</p>

          <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-300">
            {children}
          </div>
        </article>

        <nav className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-400">
          <Link href="/terms" className="hover:text-amber-300">
            Terms &amp; Conditions
          </Link>
          <Link href="/privacy" className="hover:text-amber-300">
            Privacy Policy
          </Link>
          <Link href="/refund-policy" className="hover:text-amber-300">
            No-Refund Policy
          </Link>
          <Link href="/contact" className="hover:text-amber-300">
            Contact
          </Link>
        </nav>
      </div>
    </div>
  );
}
