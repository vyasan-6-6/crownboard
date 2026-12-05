"use client";

import { useState } from "react";
import { AlertCircle, Crown, Sparkles, UserPlus, X } from "lucide-react";
import { APP_CONFIG, COUNTRIES } from "@/lib/config";
import { validateRoyalDecree, validateUsername } from "@/lib/validation";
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
  onGoogleLogin: () => Promise<{ ok: true } | { ok: false; error: string }>;
  onGuestLogin: (country: CountryCode) => Promise<void>;
}

interface FieldErrors {
  username?: string;
  email?: string;
  password?: string;
  royalDecree?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthModal({
  isOpen,
  onClose,
  onRegister,
  onLogin,
  onGoogleLogin,
  onGuestLogin,
}: AuthModalProps) {
  const [tab, setTab] = useState<"register" | "login">("register");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState<CountryCode>("US");
  const [royalDecree, setRoyalDecree] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  function validateForm(): boolean {
    const errors: FieldErrors = {};

    if (tab === "register") {
      const nameRes = validateUsername(username);
      if (!nameRes.ok) {
        errors.username = nameRes.error;
      }
      if (royalDecree.trim().length > 0) {
        const decreeRes = validateRoyalDecree(royalDecree);
        if (!decreeRes.ok) {
          errors.royalDecree = decreeRes.error;
        }
      }
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = "Please enter your email address.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email (e.g. you@example.com).";
    }

    if (!password) {
      errors.password = "Please enter a password.";
    } else if (password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!validateForm()) return;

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
          setFormError(res.error);
          return;
        }
      } else {
        const res = await onLogin({ email, password });
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
      }
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setFormError(null);
    setFieldErrors({});
    setBusy(true);
    try {
      const res = await onGoogleLogin();
      if (!res.ok) {
        setFormError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGuest() {
    setFormError(null);
    setFieldErrors({});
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
              Get +3 free welcome credits on every new account
            </p>
          </div>
        </div>

        {/* Google & Guest Quick Actions */}
        <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-white/15 disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12S6.6 21.7 12 21.7c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.2H12z"
              />
            </svg>
            Google Login
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleGuest}
            className="flex items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/15 px-3 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Guest Quick-Login
          </button>
        </div>

        <div className="mb-4 flex rounded-xl border border-white/10 bg-slate-900/80 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setFormError(null);
              setFieldErrors({});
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
              setFormError(null);
              setFieldErrors({});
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

        <form noValidate onSubmit={handleSubmit} className="space-y-3">
          {tab === "register" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((p) => ({ ...p, username: undefined }));
                    }
                  }}
                  placeholder="e.g. RoyalViper"
                  className={`w-full rounded-xl border bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none transition ${
                    fieldErrors.username
                      ? "border-rose-500 focus:border-rose-400"
                      : "border-white/10 focus:border-amber-400"
                  }`}
                />
                {fieldErrors.username && (
                  <p className="mt-1 text-[11px] font-medium text-rose-400">
                    {fieldErrors.username}
                  </p>
                )}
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
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((p) => ({ ...p, email: undefined }));
                }
              }}
              placeholder="you@example.com"
              className={`w-full rounded-xl border bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none transition ${
                fieldErrors.email
                  ? "border-rose-500 focus:border-rose-400"
                  : "border-white/10 focus:border-amber-400"
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-[11px] font-medium text-rose-400">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((p) => ({ ...p, password: undefined }));
                }
              }}
              placeholder="At least 6 characters"
              className={`w-full rounded-xl border bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none transition ${
                fieldErrors.password
                  ? "border-rose-500 focus:border-rose-400"
                  : "border-white/10 focus:border-amber-400"
              }`}
            />
            {fieldErrors.password && (
              <p className="mt-1 text-[11px] font-medium text-rose-400">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {tab === "register" && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Royal Decree (Optional Quote)
                </label>
                <span className="text-[10px] text-slate-500">
                  {royalDecree.length}/100
                </span>
              </div>
              <input
                type="text"
                maxLength={100}
                value={royalDecree}
                onChange={(e) => {
                  setRoyalDecree(e.target.value);
                  if (fieldErrors.royalDecree) {
                    setFieldErrors((p) => ({ ...p, royalDecree: undefined }));
                  }
                }}
                placeholder="Your motto when you hit #1..."
                className={`w-full rounded-xl border bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none transition ${
                  fieldErrors.royalDecree
                    ? "border-rose-500 focus:border-rose-400"
                    : "border-white/10 focus:border-amber-400"
                }`}
              />
              {fieldErrors.royalDecree && (
                <p className="mt-1 text-[11px] font-medium text-rose-400">
                  {fieldErrors.royalDecree}
                </p>
              )}
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-950/60 px-3 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {busy
              ? "Please wait..."
              : tab === "register"
              ? "Create Account & Claim +3 Credits"
              : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
