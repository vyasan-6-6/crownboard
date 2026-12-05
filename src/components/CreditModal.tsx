"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Diamond,
  Sparkles,
  Tag,
  X,
  Zap,
} from "lucide-react";
import {
  APP_CONFIG,
  CURRENCIES,
  formatCurrencyAmount,
  getPackPrice,
  type CreditPack,
} from "@/lib/config";
import { mapErrorToUserMessage } from "@/lib/errors";
import type { CheckoutPayload, CurrencyCode, PricingMode } from "@/lib/types";

interface CreditModalProps {
  isOpen: boolean;
  onClose: () => void;
  currency: CurrencyCode;
  userId: string | null;
  onRequireAuth: () => void;
  onCheckout: (payload: CheckoutPayload) => Promise<void>;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: () => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CreditModal({
  isOpen,
  onClose,
  currency,
  userId,
  onRequireAuth,
  onCheckout,
}: CreditModalProps) {
  const [mode, setMode] = useState<PricingMode>("rich");
  const [selectedPackId, setSelectedPackId] = useState<string>(
    CURRENCIES[currency].packs[2]?.id ?? CURRENCIES[currency].packs[0].id
  );
  const [processing, setProcessing] = useState(false);
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<{
    message: string;
    refId?: string;
  } | null>(null);

  if (!isOpen) return null;

  const currencyCfg = CURRENCIES[currency];
  const selectedPack: CreditPack =
    currencyCfg.packs.find((p) => p.id === selectedPackId) ??
    currencyCfg.packs[2] ??
    currencyCfg.packs[0];

  const finalPrice = getPackPrice(currencyCfg, selectedPack, mode);

  async function handleCheckoutClick() {
    if (!userId) {
      onClose();
      onRequireAuth();
      return;
    }

    setProcessing(true);
    setStatusError(null);
    setOrderRef(null);

    try {
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          packId: selectedPack.id,
          currency,
          mode,
        }),
      });

      const orderData = (await orderRes.json()) as {
        orderId?: string;
        referenceId?: string;
        amount?: number;
        credits?: number;
        provider?: "sandbox" | "razorpay";
        providerOrderId?: string | null;
        razorpayKeyId?: string | null;
        error?: string;
      };

      if (!orderRes.ok || !orderData.orderId) {
        const mapped = mapErrorToUserMessage(orderData.error ?? "Order failed");
        setStatusError({ message: mapped.message, refId: mapped.refId });
        setProcessing(false);
        return;
      }

      setOrderRef(orderData.referenceId ?? orderData.orderId);

      // Live/Test Razorpay Checkout Modal when configured
      if (
        orderData.provider === "razorpay" &&
        orderData.providerOrderId &&
        orderData.razorpayKeyId
      ) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          setStatusError({
            message: "Could not load Razorpay Checkout. Check your network and retry.",
            refId: orderData.referenceId,
          });
          setProcessing(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: orderData.razorpayKeyId,
          amount: Math.round((orderData.amount ?? finalPrice) * 100),
          currency,
          name: APP_CONFIG.name,
          description: `+${orderData.credits ?? selectedPack.credits} Leaderboard Credits`,
          order_id: orderData.providerOrderId,
          handler: async (resp: RazorpayResponse) => {
            try {
              const verifyRes = await fetch("/api/payments/verify-razorpay", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(resp),
              });
              if (!verifyRes.ok) {
                setStatusError({
                  message: "Payment verification failed. Contact support with your ref ID.",
                  refId: orderData.referenceId,
                });
                return;
              }
              await onCheckout({
                userId,
                packId: selectedPack.id,
                credits: orderData.credits ?? selectedPack.credits,
                mode,
                currency,
                amountPaid: orderData.amount ?? finalPrice,
                provider: "razorpay",
              });
              onClose();
            } finally {
              setProcessing(false);
            }
          },
          modal: {
            ondismiss: () => {
              setStatusError({
                message: "Payment cancelled. No credits were charged.",
                refId: orderData.referenceId,
              });
              setProcessing(false);
            },
          },
        });

        rzp.on("payment.failed", () => {
          setStatusError({
            message: "Payment failed. Please try another method or retry.",
            refId: orderData.referenceId,
          });
          setProcessing(false);
        });

        rzp.open();
        return;
      }

      // Simulated Sandbox Top-Up
      const confirmRes = await fetch("/api/payments/simulate-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderData.orderId,
          outcome: "paid",
        }),
      });

      const confirmData = (await confirmRes.json()) as {
        status?: string;
        credits?: number;
        error?: string;
      };

      if (!confirmRes.ok) {
        const mapped = mapErrorToUserMessage(
          confirmData.error ?? "Payment confirmation failed"
        );
        setStatusError({ message: mapped.message, refId: mapped.refId });
        setProcessing(false);
        return;
      }

      if (confirmData.status === "duplicate") {
        setStatusError({
          message: "This order was already processed. No duplicate charge occurred.",
          refId: orderData.referenceId,
        });
        setProcessing(false);
        return;
      }

      await onCheckout({
        userId,
        packId: selectedPack.id,
        credits: confirmData.credits ?? orderData.credits ?? selectedPack.credits,
        mode,
        currency,
        amountPaid: orderData.amount ?? finalPrice,
        provider: "test-instant",
      });
      onClose();
    } catch (err) {
      const mapped = mapErrorToUserMessage(
        err,
        "Checkout could not be completed. Please try again."
      );
      setStatusError({ message: mapped.message, refId: mapped.refId });
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/15 bg-[#0F1525] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3 w-3" />
            Sandbox / Razorpay-Ready Checkout
          </span>
          <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-extrabold text-white">
            Add Credits &amp; Climb
          </h2>
          <p className="text-sm text-slate-400">
            Choose your vibe. Server-verified pricing, zero client-side tampering.
          </p>
        </div>

        {/* Rich vs Poor Toggle */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("poor")}
            className={`relative rounded-2xl border p-4 text-left transition ${
              mode === "poor"
                ? "border-emerald-400 bg-emerald-500/15 shadow-lg shadow-emerald-500/10"
                : "border-white/10 bg-slate-900/70 hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                <Tag className="h-4 w-4" />
                Poor Mode
              </span>
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-300">
                50% Off
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              Half price per credit +{" "}
              <span className="font-semibold text-emerald-200">
                &ldquo;Budget Climber&rdquo;
              </span>{" "}
              profile badge.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("rich")}
            className={`relative rounded-2xl border p-4 text-left transition ${
              mode === "rich"
                ? "border-cyan-400 bg-cyan-500/15 shadow-lg shadow-cyan-500/15"
                : "border-white/10 bg-slate-900/70 hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-cyan-200">
                <Diamond className="h-4 w-4 fill-cyan-300 text-cyan-300" />
                Rich Mode
              </span>
              <span className="rounded-full bg-cyan-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-cyan-200">
                Full Price
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              Standard price + shiny{" "}
              <span className="font-semibold text-cyan-200">
                &ldquo;Full Price Flex&rdquo;
              </span>{" "}
              diamond badge.
            </p>
          </button>
        </div>

        {/* Credit Packs */}
        <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {currencyCfg.packs.map((pack) => {
            const price = getPackPrice(currencyCfg, pack, mode);
            const active = selectedPack.id === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPackId(pack.id)}
                className={`relative rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/50"
                    : "border-white/10 bg-slate-900/60 hover:border-white/25"
                }`}
              >
                {pack.popular && (
                  <span className="absolute -top-2 right-2.5 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-extrabold uppercase text-slate-950">
                    Popular
                  </span>
                )}
                <div className="font-[family-name:var(--font-display)] text-base font-extrabold text-white">
                  +{pack.credits} {pack.credits === 1 ? "Credit" : "Credits"}
                </div>
                <div className="mt-1 text-sm font-bold text-amber-300">
                  {formatCurrencyAmount(currencyCfg, price)}
                </div>
              </button>
            );
          })}
        </div>

        {statusError && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-950/60 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold">{statusError.message}</p>
              {(statusError.refId || orderRef) && (
                <p className="mt-0.5 font-mono text-[10px] text-rose-300/80">
                  Order/Support Ref: {orderRef ?? statusError.refId}
                </p>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={processing}
          onClick={handleCheckoutClick}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
        >
          <Zap className="h-4 w-4 fill-slate-950" />
          {userId
            ? processing
              ? "Processing Checkout..."
              : `Top-Up • +${selectedPack.credits} Credits (${formatCurrencyAmount(
                  currencyCfg,
                  finalPrice
                )})`
            : "Sign In or Guest Login to Add Credits"}
        </button>

        <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>
            Entertainment credits have zero cash value and are non-refundable.
          </span>
        </div>
      </div>
    </div>
  );
}
