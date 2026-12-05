"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getTierForRank } from "./config";
import { checkProfanity } from "./profanity";
import { AVATAR_GRADIENTS, SEED_ACTIVITIES, SEED_USERS } from "./seed";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import type {
  ActivityEvent,
  CheckoutPayload,
  CountryCode,
  LeaderboardUser,
} from "./types";

const STORAGE_USERS_KEY = "crownboard_users_v1";
const STORAGE_ACTIVITIES_KEY = "crownboard_activities_v1";
const STORAGE_CURRENT_USER_KEY = "crownboard_current_user_id_v1";
const STORAGE_PASSWORDS_KEY = "crownboard_demo_passwords_v1";

function sortLeaderboard(list: LeaderboardUser[]): LeaderboardUser[] {
  return [...list].sort((a, b) => {
    if (b.credits !== a.credits) return b.credits - a.credits;
    return b.updatedAt - a.updatedAt;
  });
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

  // Initial load from Supabase (if configured) or localStorage
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          const [{ data: dbUsers }, { data: dbActivities }] = await Promise.all([
            supabase.from("leaderboard_users").select("*"),
            supabase
              .from("activity_events")
              .select("*")
              .order("timestamp", { ascending: false })
              .limit(25),
          ]);

          if (!cancelled && dbUsers && dbUsers.length > 0) {
            const mapped: LeaderboardUser[] = dbUsers.map((row) => ({
              id: row.id,
              username: row.username,
              email: row.email ?? undefined,
              country: row.country as CountryCode,
              credits: row.credits,
              royalDecree: row.royal_decree ?? "",
              badge: row.badge ?? null,
              avatarColor: row.avatar_color ?? AVATAR_GRADIENTS[0],
              isGuest: Boolean(row.is_guest),
              updatedAt: Number(row.updated_at ?? Date.now()),
            }));
            setRawUsers(mapped);
          }

          if (!cancelled && dbActivities && dbActivities.length > 0) {
            const mappedActs: ActivityEvent[] = dbActivities.map((row) => ({
              id: row.id,
              username: row.username,
              country: row.country as CountryCode,
              creditsAdded: row.credits_added,
              newRank: row.new_rank,
              tierLabel: row.tier_label,
              mode: row.mode,
              timestamp: Number(row.timestamp ?? Date.now()),
            }));
            setActivities(mappedActs);
          }
        } catch {
          // Fallback to localStorage below
        }
      }

      if (typeof window !== "undefined" && !cancelled) {
        try {
          const savedUsers = window.localStorage.getItem(STORAGE_USERS_KEY);
          const savedActs = window.localStorage.getItem(STORAGE_ACTIVITIES_KEY);
          const savedUserId = window.localStorage.getItem(STORAGE_CURRENT_USER_KEY);

          if (!supabase && savedUsers) {
            const parsed = JSON.parse(savedUsers) as LeaderboardUser[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setRawUsers(parsed);
            }
          }
          if (!supabase && savedActs) {
            const parsedActs = JSON.parse(savedActs) as ActivityEvent[];
            if (Array.isArray(parsedActs)) {
              setActivities(parsedActs);
            }
          }
          if (savedUserId) {
            setCurrentUserId(savedUserId);
          }
        } catch {
          // Ignore malformed localStorage
        }
        setIsLoaded(true);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistUsers = useCallback((nextUsers: LeaderboardUser[]) => {
    setRawUsers(nextUsers);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(nextUsers));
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

  const registerUser = useCallback(
    async (params: {
      username: string;
      email: string;
      password: string;
      country: CountryCode;
      royalDecree?: string;
    }): Promise<{ ok: true; user: LeaderboardUser } | { ok: false; error: string }> => {
      const cleanName = params.username.trim();
      if (cleanName.length < 2 || cleanName.length > 20) {
        return { ok: false, error: "Username must be 2–20 characters." };
      }

      const nameCheck = checkProfanity(cleanName);
      if (!nameCheck.clean) {
        return {
          ok: false,
          error: "Please choose a cleaner username (profanity filter triggered).",
        };
      }

      const decree = (params.royalDecree ?? "Ready to climb the throne.").trim();
      const decreeCheck = checkProfanity(decree);
      if (!decreeCheck.clean) {
        return {
          ok: false,
          error: "Your Royal Decree contains blocked language. Keep it classy!",
        };
      }

      const duplicate = rawUsers.some(
        (u) =>
          u.username.toLowerCase() === cleanName.toLowerCase() ||
          (u.email && u.email.toLowerCase() === params.email.trim().toLowerCase())
      );
      if (duplicate) {
        return {
          ok: false,
          error: "An account with that username or email already exists.",
        };
      }

      const newUser: LeaderboardUser = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        username: cleanName,
        email: params.email.trim().toLowerCase(),
        country: params.country,
        credits: 2, // Welcome bonus
        royalDecree: decree,
        badge: null,
        avatarColor:
          AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
        isGuest: false,
        updatedAt: Date.now(),
      };

      if (typeof window !== "undefined") {
        const rawPw = window.localStorage.getItem(STORAGE_PASSWORDS_KEY);
        const pwMap = rawPw ? (JSON.parse(rawPw) as Record<string, string>) : {};
        pwMap[newUser.email!] = params.password;
        window.localStorage.setItem(STORAGE_PASSWORDS_KEY, JSON.stringify(pwMap));
      }

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("leaderboard_users").insert({
          id: newUser.id,
          username: newUser.username,
          email: newUser.email,
          country: newUser.country,
          credits: newUser.credits,
          royal_decree: newUser.royalDecree,
          badge: newUser.badge,
          avatar_color: newUser.avatarColor,
          is_guest: false,
          updated_at: newUser.updatedAt,
        });
      }

      persistUsers([...rawUsers, newUser]);
      persistCurrentUserId(newUser.id);
      return { ok: true, user: newUser };
    },
    [rawUsers, persistUsers, persistCurrentUserId]
  );

  const loginUser = useCallback(
    async (params: {
      email: string;
      password: string;
    }): Promise<{ ok: true; user: LeaderboardUser } | { ok: false; error: string }> => {
      const normalizedEmail = params.email.trim().toLowerCase();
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
    [rawUsers, persistCurrentUserId]
  );

  const guestQuickLogin = useCallback(
    async (country: CountryCode = "US"): Promise<LeaderboardUser> => {
      const suffix = Math.floor(100 + Math.random() * 900);
      const guestUser: LeaderboardUser = {
        id: `guest-${Date.now()}-${suffix}`,
        username: `GuestRoyalty${suffix}`,
        country,
        credits: 3,
        royalDecree: "Just testing the waters before taking the Crown.",
        badge: null,
        avatarColor:
          AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
        isGuest: true,
        updatedAt: Date.now(),
      };

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("leaderboard_users").insert({
          id: guestUser.id,
          username: guestUser.username,
          country: guestUser.country,
          credits: guestUser.credits,
          royal_decree: guestUser.royalDecree,
          badge: guestUser.badge,
          avatar_color: guestUser.avatarColor,
          is_guest: true,
          updated_at: guestUser.updatedAt,
        });
      }

      persistUsers([...rawUsers, guestUser]);
      persistCurrentUserId(guestUser.id);
      return guestUser;
    },
    [rawUsers, persistUsers, persistCurrentUserId]
  );

  const logout = useCallback(() => {
    persistCurrentUserId(null);
  }, [persistCurrentUserId]);

  /**
   * Simulates an Instant Test Top-Up (structured cleanly for Stripe/Razorpay webhooks later).
   */
  const processCreditTopUp = useCallback(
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

      const supabase = getSupabaseClient();
      if (supabase) {
        await Promise.all([
          supabase
            .from("leaderboard_users")
            .update({
              credits: updatedUser.credits,
              badge: updatedUser.badge,
              updated_at: updatedUser.updatedAt,
            })
            .eq("id", updatedUser.id),
          supabase.from("activity_events").insert({
            id: newEvent.id,
            username: newEvent.username,
            country: newEvent.country,
            credits_added: newEvent.creditsAdded,
            new_rank: newEvent.newRank,
            tier_label: newEvent.tierLabel,
            mode: newEvent.mode,
            timestamp: newEvent.timestamp,
          }),
        ]);
      }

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
      const trimmed = decree.trim();
      if (trimmed.length > 100) {
        return {
          ok: false,
          error: "Royal Decree must be 100 characters or fewer.",
        };
      }
      const check = checkProfanity(trimmed);
      if (!check.clean) {
        return {
          ok: false,
          error: "Royal Decree blocked by profanity filter.",
        };
      }

      const nextUsers = rawUsers.map((u) =>
        u.id === currentUser.id ? { ...u, royalDecree: trimmed } : u
      );

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase
          .from("leaderboard_users")
          .update({ royal_decree: trimmed })
          .eq("id", currentUser.id);
      }

      persistUsers(nextUsers);
      return { ok: true };
    },
    [currentUser, rawUsers, persistUsers]
  );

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
    guestQuickLogin,
    logout,
    processCreditTopUp,
    updateRoyalDecree,
    resetDemo,
  };
}
