"use client";

import { useEffect } from "react";
import { createErrorRefId, logStructuredError } from "@/lib/errors";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const refId = error.digest || createErrorRefId();

  useEffect(() => {
    logStructuredError("GlobalErrorBoundary", error, refId);
  }, [error, refId]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen items-center justify-center bg-[#0B0F19] p-4 text-slate-100">
        <div className="w-full max-w-md rounded-3xl border border-rose-500/30 bg-[#0F1525] p-6 text-center shadow-2xl">
          <h2 className="text-xl font-extrabold text-white">
            CrownBoard hit an unexpected error
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Please reload the page to restore the live leaderboard.
          </p>
          <p className="mt-3 font-mono text-xs text-slate-400">Ref: {refId}</p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950"
          >
            Reload / Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
