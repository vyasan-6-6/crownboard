"use client";

import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from "lucide-react";

export interface AppToast {
  id: string;
  type: "error" | "success" | "info";
  message: string;
  refId?: string;
  onRetry?: () => void;
}

interface ToastBannerProps {
  toast: AppToast | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const styles =
    toast.type === "error"
      ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
      : toast.type === "success"
      ? "border-emerald-400/40 bg-slate-900/95 text-emerald-200"
      : "border-amber-400/40 bg-slate-900/95 text-amber-100";

  const Icon =
    toast.type === "error"
      ? AlertCircle
      : toast.type === "success"
      ? CheckCircle2
      : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-4 top-20 z-50 w-full max-w-sm rounded-2xl border p-3.5 text-xs shadow-2xl backdrop-blur-md ${styles}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="flex-1 space-y-1">
          <p className="font-semibold leading-relaxed">{toast.message}</p>
          {toast.refId && (
            <p className="font-mono text-[10px] opacity-75">Ref: {toast.refId}</p>
          )}
          {toast.onRetry && (
            <button
              type="button"
              onClick={() => {
                onDismiss();
                toast.onRetry?.();
              }}
              className="mt-1 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/25"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 opacity-70 hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
