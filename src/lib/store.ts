"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { APP_CONFIG, getTierForRank } from "./config";
import { logStructuredError, mapErrorToUserMessage } from "./errors";
import { checkRateLimit } from "./rate-limit";
import { AVATAR_GRADIENTS, SEED_ACTIVITIES, SEED_USERS } from "./seed";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import type {
  ActivityEvent,
  BadgeType,
  CheckoutPayload,
  CountryCode,
  LeaderboardUser,
} from "./types";
import {
  validateCountry,
  validateRoyalDecree,
  validateUsername,
} from "./validation";

const STORAGE_USERS_KEY = "crownboard_users_v1";
const STORAGE_ACTIVITIES_KEY = "crownboard_activities_v1";
const STORAGE_CURRENT_USER_KEY = "crownboard_current_user_id_v1";
const STORAGE_PASSWORDS_KEY = "crownboard_demo_passwords_v1";
const STORAGE_LAST_RIVAL_DAY_KEY = "crownboard_last_rival_day_v1";
const STORAGE_RIVAL_START_DAY_KEY = "crownboard_rival_start_day_v1";
const RIVAL_CREDIT_STEPS = [1, 2, 3, 5, 10] as const;

function sortLeaderboard(list: LeaderboardUser[]): LeaderboardUser[] {
  return [...list].sort((a, b) => {
    if (b.credits !== a.credits) return b.credits - a.credits;
    return b.updatedAt - a.updatedAt;
  });
}

/**
 * Progressively retires dummy (seed-*) users as real players join and add credits,
 * keeping the 3 system rivals (sys-rival-*) and real users on the board.
 */
function replaceSeedUsersWithReal(list: LeaderboardUser[]): LeaderboardUser[] {
  const realAndSystemUsers = list.filter((u) => !u.id.startsWith("seed-"));
  const seedUsers = sortLeaderboard(list.filter((u) => u.id.startsWith("seed-")));
  const seedsToKeep = Math.max(0, 20 - realAndSystemUsers.length);
  return [...realAndSystemUsers, ...seedUsers.slice(0, seedsToKeep)];
}

/**
 * Keeps the 3 system rivals steady for the first 5 days (launch window, max ~48 credits),
 * then after 5 days slowly increments them by 1, 2, 3, 5, or 10 credits per day.
 */
function applyDailySystemRivalTick(
  list: LeaderboardUser[],
  currentActivities: ActivityEvent[]
): { users: LeaderboardUser[]; activities: ActivityEvent[]; changed: boolean } {
  if (typeof window === "undefined") {
    return { users: list, activities: currentActivities, changed: false };
  }
  const todayKey = new Date().toISOString().slice(0, 10);
  const startDay =
    window.localStorage.getItem(STORAGE_RIVAL_START_DAY_KEY) ?? todayKey;
  if (!window.localStorage.getItem(STORAGE_RIVAL_START_DAY_KEY)) {
    window.localStorage.setItem(STORAGE_RIVAL_START_DAY_KEY, startDay);
  }

  const daysElapsed = Math.floor(
    (Date.parse(todayKey) - Date.parse(startDay)) / (1000 * 60 * 60 * 24)
  );
  if (daysElapsed < 5) {
    return { users: list, activities: currentActivities, changed: false };
  }

  const lastDay = window.localStorage.getItem(STORAGE_LAST_RIVAL_DAY_KEY);
  if (lastDay === todayKey) {
    return { users: list, activities: currentActivities, changed: false };
  }

  window.localStorage.setItem(STORAGE_LAST_RIVAL_DAY_KEY, todayKey);
  if (!lastDay) {
    return { users: list, activities: currentActivities, changed: false };
  }

  const dayHash = todayKey
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const newEvents: ActivityEvent[] = [];
  const nextUsers = list.map((u) => {
    if (!u.id.startsWith("sys-rival-")) return u;
    const idx = Number(u.id.replace("sys-rival-", "")) || 1;
    const boost =
      RIVAL_CREDIT_STEPS[(dayHash + idx) % RIVAL_CREDIT_STEPS.length];
    return {
      ...u,
      credits: u.credits + boost,
      updatedAt: Date.now() - idx * 1000,
    };
  });

  const sorted = sortLeaderboard(nextUsers);
  for (const u of nextUsers) {
    if (!u.id.startsWith("sys-rival-")) continue;
    const oldUser = list.find((x) => x.id === u.id);
    const added = oldUser ? u.credits - oldUser.credits : 0;
    if (added > 0) {
      const rank = sorted.findIndex((x) => x.id === u.id) + 1;
      newEvents.push({
        id: `act-sys-${todayKey}-${u.id}`,
        username: u.username,
        country: u.country,
        creditsAdded: added,
        newRank: rank,
        tierLabel: getTierForRank(rank).shortLabel,
        mode: u.badge === "Budget Climber" ? "poor" : "rich",
        timestamp: Date.now(),
      });
    }
  }

  return {
    users: nextUsers,
    activities: [...newEvents, ...currentActivities].slice(0, 25),
    changed: newEvents.length > 0,
  };
}

function mapProfileRow(row: Record<string, unknown>): LeaderboardUser {
  return {
    id: String(row.id),
    username: String(row.username),
    email: row.email ? String(row.email) : undefined,
    country: validateCountry(row.country_code ?? row.country),
    credits: Number(row.credits ?? 0),
    royalDecree: String(row.royal_decree ?? ""),
    badge: (row.badge as BadgeType) ?? null,
    avatarColor: String(row.avatar_color ?? AVATAR_GRADIENTS[0]),
    isGuest: Boolean(row.is_guest),
    updatedAt: Number(row.updated_at ?? Date.now()),
  };
}

function mapActivityRow(row: Record<string, unknown>): ActivityEvent {
  return {
    id: String(row.id),
    username: String(row.username),
    country: validateCountry(row.country_code ?? row.country),
    creditsAdded: Number(row.credits_added ?? 0),
    newRank: Number(row.new_rank ?? 1),
    tierLabel: String(row.tier_label ?? "Contender"),
    mode: row.mode === "poor" ? "poor" : "rich",
    timestamp: Number(row.timestamp ?? Date.now()),
  };
}

export interface TopUpResult {
  previousRank: number;
  newRank: number;
  tookCrown: boolean;
  tierLabel: string;
}

export function useCrownBoardStore() {
  const [rawUsers, setRawUsers] = useState<LeaderboardUser[]>(SEED_USERS);
  const [activities, setActivities] = useState<ActivityEvent[]>(SEED_ACTIVITIES);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const users = useMemo(() => sortLeaderboard(rawUsers), [rawUsers]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? null,
    [users, currentUserId]
  );

  const persistUsers = useCallback((nextUsers: LeaderboardUser[]) => {
    const compacted = replaceSeedUsersWithReal(nextUsers);
    setRawUsers(compacted);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(compacted));
    }
  }, []);

  const persistActivities = useCallback((nextActs: ActivityEvent[]) => {
    const trimmed = nextActs.slice(0, 25);
    setActivities(trimmed);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_ACTIVITIES_KEY, JSON.stringify(trimmed));
    }
  }, []);

  const persistCurrentUserId = useCallback((id: string | null) => {
    setCurrentUserId(id);
    if (typeof window !== "undefined") {
      if (id) {
        window.localStorage.setItem(STORAGE_CURRENT_USER_KEY, id);
      } else {
        window.localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
      }
    }
  }, []);

  /**
   * Idempotent profile creation after OAuth or Email login.
   * Handles existing profiles and duplicate/taken usernames cleanly.
   */
  const ensureAuthProfile = useCallback(async (authUser: SupabaseAuthUser) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: existing } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle();

    if (existing) {
      const mapped = mapProfileRow(existing as Record<string, unknown>);
      setRawUsers((prev) =>
        prev.some((u) => u.id === mapped.id)
          ? prev.map((u) => (u.id === mapped.id ? mapped : u))
          : [...prev, mapped]
      );
      setCurrentUserId(authUser.id);
      return;
    }

    const meta = authUser.user_metadata ?? {};
    const rawBase = String(
      meta.username ||
        meta.full_name ||
        meta.name ||
        authUser.email?.split("@")[0] ||
        "RoyalPlayer"
    )
      .replace(/[^a-zA-Z0-9_ .-]/g, "")
      .trim()
      .slice(0, 14);

    const decreeCheck = validateRoyalDecree(
      String(meta.royal_decree ?? "Claimed my 3 welcome credits!")
    );

    // Retry up to 3 times if username collides
    for (let attempt = 0; attempt < 3; attempt++) {
      const suffix = Math.floor(10 + Math.random() * 899);
      const candidateName =
        attempt === 0 && rawBase.length >= 2
          ? `${rawBase}_${suffix}`.slice(0, 20)
          : `Player_${suffix}`;

      const newProfile = {
        id: authUser.id,
        username: candidateName,
        email: authUser.email ?? null,
        country_code: validateCountry(meta.country),
        credits: 3, // 3 free welcome credits
        royal_decree: decreeCheck.ok ? decreeCheck.value : "Ready to climb!",
        badge: null,
        avatar_color:
          AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
        is_guest: false,
        updated_at: Date.now(),
      };

      const { data: inserted, error } = await supabase
        .from("profiles")
        .upsert(newProfile, { onConflict: "id" })
        .select("*")
        .maybeSingle();

      if (!error && inserted) {
        const mapped = mapProfileRow(inserted as Record<string, unknown>);
        setRawUsers((prev) =>
          prev.some((u) => u.id === mapped.id) ? prev : [...prev, mapped]
        );
        setCurrentUserId(mapped.id);
        return;
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();

    async function hydrate() {
      if (supabase) {
        try {
          const [{ data: dbProfiles }, { data: dbActivities }, { data: sessionData }] =
            await Promise.all([
              supabase.from("profiles").select("*"),
              supabase
                .from("activity_events")
                .select("*")
                .order("timestamp", { ascending: false })
                .limit(25),
              supabase.auth.getSession(),
            ]);

          if (!cancelled && dbProfiles && dbProfiles.length > 0) {
            setRawUsers(
              dbProfiles.map((r) => mapProfileRow(r as Record<string, unknown>))
            );
          }

          if (!cancelled && dbActivities && dbActivities.length > 0) {
            setActivities(
              dbActivities.map((r) => mapActivityRow(r as Record<string, unknown>))
            );
          }

          if (!cancelled && sessionData?.session?.user) {
            await ensureAuthProfile(sessionData.session.user);
          } else if (!cancelled && typeof window !== "undefined") {
            const savedGuestId = window.localStorage.getItem(STORAGE_CURRENT_USER_KEY);
            if (savedGuestId?.startsWith("guest-")) {
              setCurrentUserId(savedGuestId);
            }
          }
        } catch (err) {
          logStructuredError("hydrate Supabase", err);
        }
      }

      if (typeof window !== "undefined" && !cancelled && !supabase) {
        try {
          const savedUsers = window.localStorage.getItem(STORAGE_USERS_KEY);
          const savedActs = window.localStorage.getItem(STORAGE_ACTIVITIES_KEY);
          const savedUserId = window.localStorage.getItem(STORAGE_CURRENT_USER_KEY);

          if (savedUsers) {
            const parsed = JSON.parse(savedUsers) as LeaderboardUser[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              const savedActsParsed = savedActs
                ? (JSON.parse(savedActs) as ActivityEvent[])
                : SEED_ACTIVITIES;
              const ticked = applyDailySystemRivalTick(parsed, savedActsParsed);
              setRawUsers(ticked.users);
              setActivities(ticked.activities);
              if (ticked.changed) {
                window.localStorage.setItem(
                  STORAGE_USERS_KEY,
                  JSON.stringify(ticked.users)
                );
                window.localStorage.setItem(
                  STORAGE_ACTIVITIES_KEY,
                  JSON.stringify(ticked.activities)
                );
              }
            }
          } else {
            const ticked = applyDailySystemRivalTick(SEED_USERS, SEED_ACTIVITIES);
            setRawUsers(ticked.users);
            setActivities(ticked.activities);
          }
          if (savedUserId) {
            setCurrentUserId(savedUserId);
          }
        } catch {
          // Ignore malformed localStorage
        }
      }

      if (!cancelled) {
        setIsLoaded(true);
      }
    }

    hydrate();

    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void ensureAuthProfile(session.user);
      }
    });

    const channel = supabase
      .channel("crownboard-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldId = String((payload.old as Record<string, unknown>).id ?? "");
            setRawUsers((prev) => prev.filter((u) => u.id !== oldId));
            return;
          }
          const updated = mapProfileRow(payload.new as Record<string, unknown>);
          setRawUsers((prev) => {
            const exists = prev.some((u) => u.id === updated.id);
            return exists
              ? prev.map((u) => (u.id === updated.id ? updated : u))
              : [...prev, updated];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity_events" },
        (payload) => {
          const act = mapActivityRow(payload.new as Record<string, unknown>);
          setActivities((prev) => {
            if (prev.some((a) => a.id === act.id)) return prev;
            return [act, ...prev].slice(0, 25);
          });
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      authSub.subscription.unsubscribe();
      void supabase.removeChannel(channel);
    };
  }, [ensureAuthProfile]);

  const registerUser = useCallback(
    async (params: {
      username: string;
      email: string;
      password: string;
      country: CountryCode;
      royalDecree?: string;
    }): Promise<{ ok: true; user: LeaderboardUser } | { ok: false; error: string }> => {
      const rl = checkRateLimit("client-auth", 5, 30_000);
      if (!rl.allowed) {
        return {
          ok: false,
          error: `Too many attempts. Please wait ${rl.retryAfterSeconds}s.`,
        };
      }

      const nameCheck = validateUsername(params.username);
      if (!nameCheck.ok) return { ok: false, error: nameCheck.error };

      const decreeCheck = validateRoyalDecree(
        params.royalDecree ?? "Ready to climb the throne."
      );
      if (!decreeCheck.ok) return { ok: false, error: decreeCheck.error };

      const cleanEmail = params.email.trim().toLowerCase();
      const duplicate = rawUsers.some(
        (u) =>
          u.username.toLowerCase() === nameCheck.value.toLowerCase() ||
          (u.email && u.email.toLowerCase() === cleanEmail)
      );
      if (duplicate) {
        return {
          ok: false,
          error: "An account with that username or email already exists.",
        };
      }

      const country = validateCountry(params.country);
      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: params.password,
          options: {
            data: {
              username: nameCheck.value,
              country,
              royal_decree: decreeCheck.value,
            },
          },
        });
        if (error || !data.user) {
          return {
            ok: false,
            error: mapErrorToUserMessage(error, "Could not create account.").message,
          };
        }

        await ensureAuthProfile(data.user);
        const created: LeaderboardUser = {
          id: data.user.id,
          username: nameCheck.value,
          email: cleanEmail,
          country,
          credits: 3,
          royalDecree: decreeCheck.value,
          badge: null,
          avatarColor: AVATAR_GRADIENTS[0],
          updatedAt: Date.now(),
        };
        return { ok: true, user: created };
      }

      const newUser: LeaderboardUser = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        username: nameCheck.value,
        email: cleanEmail,
        country,
        credits: 3,
        royalDecree: decreeCheck.value,
        badge: null,
        avatarColor:
          AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
        isGuest: false,
        updatedAt: Date.now(),
      };

      if (typeof window !== "undefined") {
        const rawPw = window.localStorage.getItem(STORAGE_PASSWORDS_KEY);
        const pwMap = rawPw ? (JSON.parse(rawPw) as Record<string, string>) : {};
        pwMap[cleanEmail] = params.password;
        window.localStorage.setItem(STORAGE_PASSWORDS_KEY, JSON.stringify(pwMap));
      }

      persistUsers([...rawUsers, newUser]);
      persistCurrentUserId(newUser.id);
      return { ok: true, user: newUser };
    },
    [rawUsers, persistUsers, persistCurrentUserId, ensureAuthProfile]
  );

  const loginUser = useCallback(
    async (params: {
      email: string;
      password: string;
    }): Promise<{ ok: true; user: LeaderboardUser } | { ok: false; error: string }> => {
      const rl = checkRateLimit("client-auth", 5, 30_000);
      if (!rl.allowed) {
        return {
          ok: false,
          error: `Too many sign-in attempts. Please wait ${rl.retryAfterSeconds}s.`,
        };
      }

      const normalizedEmail = params.email.trim().toLowerCase();
      const supabase = getSupabaseClient();

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: params.password,
        });
        if (error || !data.user) {
          return {
            ok: false,
            error: mapErrorToUserMessage(error, "Invalid email or password.").message,
          };
        }
        await ensureAuthProfile(data.user);
        const matched = rawUsers.find((u) => u.id === data.user?.id);
        return {
          ok: true,
          user: matched ?? {
            id: data.user.id,
            username: normalizedEmail.split("@")[0],
            email: normalizedEmail,
            country: "US",
            credits: 3,
            royalDecree: "",
            badge: null,
            avatarColor: AVATAR_GRADIENTS[0],
            updatedAt: Date.now(),
          },
        };
      }

      const found = rawUsers.find(
        (u) => u.email?.toLowerCase() === normalizedEmail
      );
      if (!found) {
        return {
          ok: false,
          error: "No account found for that email. Try Register or Guest Login!",
        };
      }

      if (typeof window !== "undefined") {
        const rawPw = window.localStorage.getItem(STORAGE_PASSWORDS_KEY);
        const pwMap = rawPw ? (JSON.parse(rawPw) as Record<string, string>) : {};
        if (pwMap[normalizedEmail] && pwMap[normalizedEmail] !== params.password) {
          return { ok: false, error: "Incorrect password." };
        }
      }

      persistCurrentUserId(found.id);
      return { ok: true, user: found };
    },
    [rawUsers, persistCurrentUserId, ensureAuthProfile]
  );

  const loginWithGoogle = useCallback(
    async (): Promise<{ ok: true } | { ok: false; error: string }> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            "Google Login requires Supabase keys in .env.local. Use Guest Quick-Login or Email in local demo mode!",
        };
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback`
              : undefined,
        },
      });
      if (error) {
        return {
          ok: false,
          error: mapErrorToUserMessage(
            error,
            "Google sign-in could not start. Please try again."
          ).message,
        };
      }
      return { ok: true };
    },
    []
  );

  const guestQuickLogin = useCallback(
    async (country: CountryCode = "US"): Promise<LeaderboardUser> => {
      const suffix = Math.floor(100 + Math.random() * 900);
      const guestUser: LeaderboardUser = {
        id: `guest-${Date.now()}-${suffix}`,
        username: `GuestRoyalty${suffix}`,
        country: validateCountry(country),
        credits: 3,
        royalDecree: "Just testing the waters before taking the Crown.",
        badge: null,
        avatarColor:
          AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
        isGuest: true,
        updatedAt: Date.now(),
      };

      persistUsers([...rawUsers, guestUser]);
      persistCurrentUserId(guestUser.id);
      return guestUser;
    },
    [rawUsers, persistUsers, persistCurrentUserId]
  );

  const logout = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    persistCurrentUserId(null);
  }, [persistCurrentUserId]);

  /**
   * Applies verified server-computed credit grant to local state (and relies on
   * Supabase Realtime / service_role webhook when SUPABASE_SERVICE_ROLE_KEY is active).
   */
  const applyVerifiedCreditGrant = useCallback(
    async (payload: CheckoutPayload): Promise<TopUpResult | null> => {
      const prevSorted = sortLeaderboard(rawUsers);
      const previousRank =
        prevSorted.findIndex((u) => u.id === payload.userId) + 1;
      const targetUser = rawUsers.find((u) => u.id === payload.userId);
      if (!targetUser) return null;

      const newBadge =
        payload.mode === "rich" ? "Full Price Flex" : "Budget Climber";
      const updatedUser: LeaderboardUser = {
        ...targetUser,
        credits: targetUser.credits + payload.credits,
        badge: newBadge,
        updatedAt: Date.now(),
      };

      const nextUsers = rawUsers.map((u) =>
        u.id === payload.userId ? updatedUser : u
      );
      const nextSorted = sortLeaderboard(nextUsers);
      const newRank = nextSorted.findIndex((u) => u.id === payload.userId) + 1;
      const tier = getTierForRank(newRank);

      const newEvent: ActivityEvent = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        username: updatedUser.username,
        country: updatedUser.country,
        creditsAdded: payload.credits,
        newRank,
        tierLabel: tier.shortLabel,
        mode: payload.mode,
        timestamp: Date.now(),
      };

      persistUsers(nextUsers);
      persistActivities([newEvent, ...activities]);

      return {
        previousRank,
        newRank,
        tookCrown: newRank === 1 && previousRank !== 1,
        tierLabel: tier.label,
      };
    },
    [rawUsers, activities, persistUsers, persistActivities]
  );

  const updateRoyalDecree = useCallback(
    async (
      decree: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!currentUser) return { ok: false, error: "Not signed in." };

      const rl = checkRateLimit(`decree:${currentUser.id}`, 5, 30_000);
      if (!rl.allowed) {
        return {
          ok: false,
          error: `Please wait ${rl.retryAfterSeconds}s before updating again.`,
        };
      }

      const check = validateRoyalDecree(decree);
      if (!check.ok) return { ok: false, error: check.error };

      try {
        const res = await fetch("/api/profile/decree", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: currentUser.id, decree: check.value }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          return { ok: false, error: data.error ?? "Could not update decree." };
        }
      } catch {
        // Offline / local fallback
      }

      const nextUsers = rawUsers.map((u) =>
        u.id === currentUser.id ? { ...u, royalDecree: check.value } : u
      );
      persistUsers(nextUsers);
      return { ok: true };
    },
    [currentUser, rawUsers, persistUsers]
  );

  const claimShareReward = useCallback(async (): Promise<
    (TopUpResult & { creditsAdded: number }) | null
  > => {
    if (!currentUser) return null;
    const reward = APP_CONFIG.shareRewardCredits;

    try {
      await fetch("/api/profile/share-reward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id }),
      });
    } catch {
      // Continue with local state update if offline
    }

    const prevSorted = sortLeaderboard(rawUsers);
    const previousRank =
      prevSorted.findIndex((u) => u.id === currentUser.id) + 1;

    const updatedUser: LeaderboardUser = {
      ...currentUser,
      credits: currentUser.credits + reward,
      updatedAt: Date.now(),
    };

    const nextUsers = replaceSeedUsersWithReal(
      rawUsers.map((u) => (u.id === currentUser.id ? updatedUser : u))
    );
    const nextSorted = sortLeaderboard(nextUsers);
    const newRank = nextSorted.findIndex((u) => u.id === currentUser.id) + 1;
    const tier = getTierForRank(newRank);

    const newEvent: ActivityEvent = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      username: updatedUser.username,
      country: updatedUser.country,
      creditsAdded: reward,
      newRank,
      tierLabel: tier.shortLabel,
      mode: "rich",
      timestamp: Date.now(),
    };

    persistUsers(nextUsers);
    persistActivities([newEvent, ...activities]);

    return {
      previousRank,
      newRank,
      tookCrown: newRank === 1 && previousRank !== 1,
      tierLabel: tier.label,
      creditsAdded: reward,
    };
  }, [currentUser, rawUsers, activities, persistUsers, persistActivities]);

  const resetDemo = useCallback(() => {
    persistUsers(SEED_USERS);
    persistActivities(SEED_ACTIVITIES);
    persistCurrentUserId(null);
  }, [persistUsers, persistActivities, persistCurrentUserId]);

  return {
    users,
    currentUser,
    activities,
    isLoaded,
    usingSupabase: isSupabaseConfigured,
    registerUser,
    loginUser,
    loginWithGoogle,
    guestQuickLogin,
    logout,
    processCreditTopUp: applyVerifiedCreditGrant,
    claimShareReward,
    updateRoyalDecree,
    resetDemo,
  };
}
