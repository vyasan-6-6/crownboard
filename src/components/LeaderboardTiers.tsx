"use client";

import { useState } from "react";
import {
  Award,
  Check,
  Crown,
  Diamond,
  Edit3,
  Flame,
  Gem,
  Shield,
  Tag,
  X,
} from "lucide-react";
import { COUNTRIES } from "@/lib/config";
import { validateRoyalDecree } from "@/lib/validation";
import type { LeaderboardUser } from "@/lib/types";

interface LeaderboardTiersProps {
  users: LeaderboardUser[];
  currentUserId: string | null;
  onUpdateDecree: (decree: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}

function UserBadge({ badge }: { badge: LeaderboardUser["badge"] }) {
  if (!badge) return null;
  if (badge === "Full Price Flex") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-cyan-200 shadow-sm shadow-cyan-500/20">
        <Diamond className="h-2.5 w-2.5 fill-cyan-300 text-cyan-300" />
        Full Price Flex
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-300">
      <Tag className="h-2.5 w-2.5" />
      Budget Climber
    </span>
  );
}

function AvatarCircle({
  username,
  gradient,
  avatarUrl,
  size = "md",
}: {
  username: string;
  gradient: string;
  avatarUrl?: string;
  size?: "lg" | "md" | "sm";
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const dims =
    size === "lg"
      ? "h-16 w-16 text-2xl sm:h-20 sm:w-20 sm:text-3xl"
      : size === "md"
      ? "h-11 w-11 text-base"
      : "h-8 w-8 text-xs";

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={`${username} avatar`}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`shrink-0 rounded-2xl object-cover shadow-lg ring-2 ring-white/20 ${dims}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} font-[family-name:var(--font-display)] font-bold text-slate-950 shadow-lg ring-2 ring-white/20 ${dims}`}
    >
      {username.slice(0, 2).toUpperCase()}
    </div>
  );
}

export function LeaderboardTiers({
  users,
  currentUserId,
  onUpdateDecree,
}: LeaderboardTiersProps) {
  const [editingDecree, setEditingDecree] = useState(false);
  const [decreeDraft, setDecreeDraft] = useState("");
  const [decreeError, setDecreeError] = useState<string | null>(null);
  const [contendersLimit, setContendersLimit] = useState(10);

  const crownUser = users[0];
  const platinumUsers = users.slice(1, 3);
  const emeraldUsers = users.slice(3, 6);
  const bronzeUsers = users.slice(6, 11);
  const contenderUsers = users.slice(11);
  const visibleContenders = contenderUsers.slice(0, contendersLimit);

  async function saveDecree() {
    setDecreeError(null);
    const localCheck = validateRoyalDecree(decreeDraft);
    if (!localCheck.ok) {
      setDecreeError(localCheck.error);
      return;
    }
    const res = await onUpdateDecree(localCheck.value);
    if (!res.ok) {
      setDecreeError(res.error);
      return;
    }
    setEditingDecree(false);
  }

  return (
    <div className="space-y-8">
      {/* #1 THE CROWN */}
      {crownUser && (
        <section aria-label="Rank 1 The Crown">
          <div className="relative overflow-hidden rounded-3xl border border-amber-400/50 bg-gradient-to-br from-amber-500/20 via-slate-900/95 to-yellow-600/15 p-6 sm:p-8 animate-gold-glow">
            <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-400/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-yellow-500/10 blur-3xl" />

            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4 sm:items-center sm:gap-5">
                <div className="relative">
                  <div className="animate-crown-float absolute -top-5 left-1/2 -translate-x-1/2">
                    <Crown
                      className="h-8 w-8 fill-amber-300 text-amber-200 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]"
                      strokeWidth={2}
                    />
                  </div>
                  <AvatarCircle
                    username={crownUser.username}
                    gradient={crownUser.avatarColor}
                    size="lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-slate-950">
                      #1 The Crown
                    </span>
                    <span className="text-lg" title={COUNTRIES[crownUser.country].name}>
                      {COUNTRIES[crownUser.country].flag}
                    </span>
                    <UserBadge badge={crownUser.badge} />
                    {crownUser.id === currentUserId && (
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        You
                      </span>
                    )}
                  </div>

                  <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {crownUser.username}
                  </h2>

                  {/* Royal Decree */}
                  {editingDecree && crownUser.id === currentUserId ? (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={100}
                          value={decreeDraft}
                          onChange={(e) => {
                            setDecreeDraft(e.target.value);
                            if (decreeError) setDecreeError(null);
                          }}
                          placeholder="Enter your Royal Decree..."
                          className={`w-full max-w-md rounded-xl border bg-slate-950/80 px-3 py-1.5 text-sm text-white outline-none ${
                            decreeError
                              ? "border-rose-500 focus:border-rose-400"
                              : "border-amber-400/40 focus:border-amber-300"
                          }`}
                        />
                        <span className="text-[10px] text-slate-400">
                          {decreeDraft.length}/100
                        </span>
                        <button
                          type="button"
                          onClick={saveDecree}
                          className="rounded-lg bg-amber-400 p-1.5 text-slate-950 hover:bg-amber-300"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDecree(false);
                            setDecreeError(null);
                          }}
                          className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:bg-white/20"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {decreeError && (
                        <p className="text-xs text-rose-400">{decreeError}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <p className="text-sm italic text-amber-100/90 sm:text-base">
                        &ldquo;{crownUser.royalDecree || "All hail the Crown."}&rdquo;
                      </p>
                      {crownUser.id === currentUserId && (
                        <button
                          type="button"
                          onClick={() => {
                            setDecreeDraft(crownUser.royalDecree);
                            setEditingDecree(true);
                          }}
                          title="Edit Royal Decree"
                          className="rounded-md p-1 text-amber-300/80 transition hover:bg-amber-400/20 hover:text-amber-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-row items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-slate-950/60 px-5 py-3.5 sm:flex-col sm:items-end">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-300/80">
                  Total Credits
                </span>
                <span className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-amber-300 sm:text-4xl">
                  {crownUser.credits.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* #2 - #3 PLATINUM */}
      {platinumUsers.length > 0 && (
        <section aria-label="Platinum Tier">
          <div className="mb-3 flex items-center gap-2">
            <Gem className="h-4 w-4 text-cyan-300" />
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-wider text-cyan-200">
              Platinum Tier — Ranks #2–#3
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {platinumUsers.map((user, idx) => {
              const rank = idx + 2;
              const isMe = user.id === currentUserId;
              return (
                <div
                  key={user.id}
                  className={`relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-0.5 ${
                    isMe
                      ? "border-cyan-300 bg-gradient-to-br from-cyan-400/20 via-slate-900 to-sky-500/15 shadow-lg shadow-cyan-500/20"
                      : "border-cyan-400/30 bg-gradient-to-br from-slate-800/80 via-slate-900/95 to-cyan-950/40 shadow-md shadow-cyan-500/10"
                  }`}
                >
                  <div className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-cyan-200/5 to-transparent" />
                  <div className="relative flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <AvatarCircle
                        username={user.username}
                        gradient={user.avatarColor}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-cyan-300/15 px-2 py-0.5 text-xs font-bold text-cyan-200">
                            #{rank}
                          </span>
                          <span>{COUNTRIES[user.country].flag}</span>
                          <UserBadge badge={user.badge} />
                          {isMe && (
                            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate font-[family-name:var(--font-display)] text-lg font-bold text-white">
                          {user.username}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          {user.royalDecree || "Chasing the throne."}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-cyan-200">
                        {user.credits.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-400">credits</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* #4 - #6 EMERALD */}
      {emeraldUsers.length > 0 && (
        <section aria-label="Emerald Tier">
          <div className="mb-3 flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-wider text-emerald-300">
              Emerald Tier — Ranks #4–#6
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {emeraldUsers.map((user, idx) => {
              const rank = idx + 4;
              const isMe = user.id === currentUserId;
              return (
                <div
                  key={user.id}
                  className={`rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-0.5 ${
                    isMe
                      ? "border-emerald-400 bg-gradient-to-br from-emerald-500/20 to-slate-900 shadow-lg shadow-emerald-500/15"
                      : "border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 via-slate-900/95 to-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarCircle
                        username={user.username}
                        gradient={user.avatarColor}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-xs font-bold text-emerald-300">
                            #{rank}
                          </span>
                          <span>{COUNTRIES[user.country].flag}</span>
                          {isMe && (
                            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-[family-name:var(--font-display)] text-base font-bold text-white">
                          {user.username}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-[family-name:var(--font-display)] text-xl font-extrabold text-emerald-300">
                        {user.credits.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-400">credits</div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-slate-400">
                      {user.royalDecree || "Emerald elite."}
                    </p>
                    <UserBadge badge={user.badge} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* #7 - #11 BRONZE */}
      {bronzeUsers.length > 0 && (
        <section aria-label="Bronze Tier">
          <div className="mb-3 flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500" />
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-wider text-amber-400">
              Bronze Tier — Ranks #7–#11
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bronzeUsers.map((user, idx) => {
              const rank = idx + 7;
              const isMe = user.id === currentUserId;
              return (
                <div
                  key={user.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-all duration-300 hover:-translate-y-0.5 ${
                    isMe
                      ? "border-amber-500 bg-amber-500/15 shadow-md shadow-amber-500/15"
                      : "border-amber-700/35 bg-gradient-to-br from-amber-950/25 via-slate-900/95 to-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-xs font-bold text-amber-400">
                      #{rank}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span>{COUNTRIES[user.country].flag}</span>
                        <span className="truncate font-semibold text-sm text-white">
                          {user.username}
                        </span>
                        {isMe && (
                          <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            You
                          </span>
                        )}
                      </div>
                      <div className="mt-1">
                        <UserBadge badge={user.badge} />
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-[family-name:var(--font-display)] text-lg font-bold text-amber-300">
                      {user.credits.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">credits</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* #12+ THE CONTENDERS */}
      {contenderUsers.length > 0 && (
        <section aria-label="The Contenders">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-slate-400" />
              <h3 className="font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-wider text-slate-300">
                The Contenders — Ranks #12+
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              {contenderUsers.length} {contenderUsers.length === 1 ? "player" : "players"}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Rank</th>
                    <th className="px-4 py-3 font-semibold">Player</th>
                    <th className="hidden px-4 py-3 font-semibold sm:table-cell">
                      Badge
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {visibleContenders.map((user, idx) => {
                    const rank = idx + 12;
                    const isMe = user.id === currentUserId;
                    return (
                      <tr
                        key={user.id}
                        className={
                          isMe
                            ? "bg-amber-400/10 text-white"
                            : "transition hover:bg-white/[0.03]"
                        }
                      >
                        <td className="px-4 py-3 font-mono text-xs font-bold text-slate-400">
                          #{rank}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span>{COUNTRIES[user.country].flag}</span>
                            <span className="font-semibold text-slate-100">
                              {user.username}
                            </span>
                            {isMe && (
                              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                You
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 sm:table-cell">
                          <UserBadge badge={user.badge} />
                        </td>
                        <td className="px-4 py-3 text-right font-[family-name:var(--font-display)] font-bold text-slate-200">
                          {user.credits.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {contendersLimit < contenderUsers.length && (
              <div className="border-t border-white/10 bg-slate-950/40 p-3 text-center">
                <button
                  type="button"
                  onClick={() => setContendersLimit((n) => n + 15)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  Show More Contenders ({contenderUsers.length - contendersLimit} remaining)
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
