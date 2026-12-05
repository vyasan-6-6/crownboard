"use client";

import { useState } from "react";
import { Crown, Sparkles, UserPlus, X } from "lucide-react";
import { APP_CONFIG, COUNTRIES } from "@/lib/config";
import type { CountryCode } from "@/lib/types";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (params: {
    username: string;
    email: string;
    password: string;
    country: CountryCode;
    royalDecree?: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  onLogin: (params: {
    email: string;
    password: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  onGuestLogin: (country: CountryCode) => Promise<void>;
}

export function AuthModal({
  isOpen,
  onClose,
  onRegister,
  onLogin,
  onGuestLogin,
}: AuthModalProps) {
  const [tab, setTab] = useState<"register" | "login">("register");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState<CountryCode>("US");
  const [royalDecree, setRoyalDecree] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (tab === "register") {
        const res = await onRegister({
          username,
          email,
          password,
          country,
          royalDecree,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
      } else {
        const res = await onLogin({ email, password });
        if (!res.ok) {
          setError(res.error);
          return;
        }
      }
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function handleGuest() {
    setBusy(true);
    try {
      await onGuestLogin(country);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-[#0F1525] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close auth modal"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
              Join {APP_CONFIG.name}
            </h2>
            <p className="text-xs text-slate-400">
              Get +2 free welcome credits on sign up
            </p>
          </div>
        </div>

        {/* Guest Quick-Login */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGuest}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/15 px-4 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-400/25"
        >
          <Sparkles className="h-4 w-4 text-amber-300" />
          Guest Quick-Login (Instant Play)
        </button>

        <div className="mb-4 flex rounded-xl border border-white/10 bg-slate-900/80 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 transition ${
              tab === "register"
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 transition ${
              tab === "login"
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === "register" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. RoyalViper"
                  className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Country
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value as CountryCode)}
                  className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                >
                  {Object.entries(COUNTRIES).map(([code, info]) => (
                    <option key={code} value={code}>
                      {info.flag} {info.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          {tab === "register" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Royal Decree (Optional Quote)
              </label>
              <input
                type="text"
                maxLength={100}
                value={royalDecree}
                onChange={(e) => setRoyalDecree(e.target.value)}
                placeholder="Your motto when you hit #1..."
                className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {tab === "register" ? "Create Account & Claim +2 Credits" : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
