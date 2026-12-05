"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, ShieldAlert } from "lucide-react";
import { createErrorRefId, logStructuredError } from "@/lib/errors";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const refId = error.digest || createErrorRefId();

  useEffect(() => {
    logStructuredError("RouteErrorBoundary", error, refId);
  }, [error, refId]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#0B0F19] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-rose-500/30 bg-[#0F1525] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
          Something hit a snag
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          The leaderboard ran into an unexpected hiccup. Your rank and credits are safe.
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-300">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          Ref: {refId}
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:brightness-110"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Reload Page
          </button>
        </div>
      </div>
    </div>
  );
}
