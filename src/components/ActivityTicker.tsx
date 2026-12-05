"use client";

import { Activity } from "lucide-react";
import { COUNTRIES } from "@/lib/config";
import type { ActivityEvent } from "@/lib/types";

interface ActivityTickerProps {
  activities: ActivityEvent[];
}

export function ActivityTicker({ activities }: ActivityTickerProps) {
  if (activities.length === 0) return null;

  const items = [...activities, ...activities];

  return (
    <div className="border-b border-white/5 bg-slate-950/70 py-2 overflow-hidden">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 sm:px-6">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
          <Activity className="h-3 w-3 animate-pulse" />
          Live Moves
        </span>
        <div className="relative flex-1 overflow-hidden">
          <div className="animate-ticker gap-8 text-xs text-slate-300">
            {items.map((act, idx) => (
              <span
                key={`${act.id}-${idx}`}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap"
              >
                <span className="font-semibold text-white">{act.username}</span>
                <span>{COUNTRIES[act.country]?.flag ?? "🌍"}</span>
                <span className="text-slate-400">added</span>
                <span className="font-semibold text-amber-300">
                  +{act.creditsAdded} {act.creditsAdded === 1 ? "credit" : "credits"}
                </span>
                <span className="text-slate-400">and climbed to</span>
                <span className="font-bold text-white">
                  #{act.newRank} ({act.tierLabel})
                </span>
                {act.mode === "rich" ? (
                  <span className="text-cyan-300">💎</span>
                ) : (
                  <span className="text-emerald-300">🏷️</span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
