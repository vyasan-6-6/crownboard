"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { getTierForRank } from "./config";
import { checkProfanity } from "./profanity";
import { AVATAR_GRADIENTS, SEED_ACTIVITIES, SEED_USERS } from "./seed";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import type {
  ActivityEvent,
  BadgeType,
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

function mapProfileRow(row: Record<string, unknown>): LeaderboardUser {
  return {
    id: String(row.id),
    username: String(row.username),
    email: row.email ? String(row.email) : undefined,
    country: (row.country as CountryCode) ?? "US",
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
    country: (row.country as CountryCode) ?? "US",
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

  // Ensure an authenticated Supabase user has a profile row with 3 welcome credits
  const ensureAuthProfile = useCallback(async (authUser: SupabaseAuthUser) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: existing } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle();

    if (existing) {
      setCurrentUserId(authUser.id);
      return;
    }

    const meta = authUser.user_metadata ?? {};
    const baseName = String(
      meta.username ||
        meta.full_name ||
        meta.name ||
        authUser.email?.split("@")[0] ||
        "RoyalPlayer"
    )
      .replace(/[^a-zA-Z0-9_ ]/g, "")
      .trim()
      .slice(0, 16);

    const uniqueName = `${baseName || "Player"}${Math.floor(10 + Math.random() * 89)}`;
    const newProfile = {
      id: authUser.id,
      username: uniqueName,
      email: authUser.email ?? null,
      country: (meta.country as CountryCode) ?? "US",
      credits: 3, // 3 free welcome credits
      royal_decree: String(meta.royal_decree ?? "Claimed my 3 welcome credits!"),
      badge: null,
      avatar_color:
        AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
      is_guest: false,
      updated_at: Date.now(),
    };

    const { data: inserted } = await supabase
      .from("profiles")
      .insert(newProfile)
      .select("*")
      .maybeSingle();

    if (inserted) {
      const mapped = mapProfileRow(inserted as Record<string, unknown>);
      setRawUsers((prev) =>
        prev.some((u) => u.id === mapped.id) ? prev : [...prev, mapped]
      );
      setCurrentUserId(mapped.id);
    }
  }, []);

  // Initial load + Supabase Realtime subscription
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

          if (!cancelled && dbProfiles) {
            if (dbProfiles.length > 0) {
              setRawUsers(
                dbProfiles.map((r) => mapProfileRow(r as Record<string, unknown>))
              );
            } else {
              // Auto-seed the shared Supabase board on first run
              const seedRows = SEED_USERS.map((u) => ({
                id: u.id,
                username: u.username,
                email: u.email ?? null,
                country: u.country,
                credits: u.credits,
                royal_decree: u.royalDecree,
                badge: u.badge,
                avatar_color: u.avatarColor,
                is_guest: Boolean(u.isGuest),
                updated_at: u.updatedAt,
              }));
              await supabase.from("profiles").upsert(seedRows);
              setRawUsers(SEED_USERS);
            }
          }

          if (!cancelled && dbActivities) {
            if (dbActivities.length > 0) {
              setActivities(
                dbActivities.map((r) => mapActivityRow(r as Record<string, unknown>))
              );
            } else {
              const seedActRows = SEED_ACTIVITIES.map((a) => ({
                id: a.id,
                username: a.username,
                country: a.country,
                credits_added: a.creditsAdded,
                new_rank: a.newRank,
                tier_label: a.tierLabel,
                mode: a.mode,
                timestamp: a.timestamp,
              }));
              await supabase.from("activity_events").upsert(seedActRows);
              setActivities(SEED_ACTIVITIES);
            }
          }

          if (!cancelled && sessionData?.session?.user) {
            await ensureAuthProfile(sessionData.session.user);
          } else if (!cancelled && typeof window !== "undefined") {
            const savedGuestId = window.localStorage.getItem(STORAGE_CURRENT_USER_KEY);
            if (savedGuestId?.startsWith("guest-")) {
              setCurrentUserId(savedGuestId);
            }
          }
        } catch {
          // Fallback to localStorage below if Supabase query fails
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
              setRawUsers(parsed);
            }
          }
          if (savedActs) {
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

    // Live Realtime channel for profiles & activity_events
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

      const supabase = getSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: params.email.trim().toLowerCase(),
          password: params.password,
          options: {
            data: {
              username: cleanName,
              country: params.country,
              royal_decree: decree,
            },
          },
        });
        if (error || !data.user) {
          return {
            ok: false,
            error: error?.message ?? "Failed to create Supabase account.",
          };
        }

        const newUser: LeaderboardUser = {
          id: data.user.id,
          username: cleanName,
          email: params.email.trim().toLowerCase(),
          country: params.country,
          credits: 3, // 3 free welcome credits
          royalDecree: decree,
          badge: null,
          avatarColor:
            AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
          isGuest: false,
          updatedAt: Date.now(),
        };

        await supabase.from("profiles").upsert({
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

        setRawUsers((prev) =>
          prev.some((u) => u.id === newUser.id) ? prev : [...prev, newUser]
        );
        persistCurrentUserId(newUser.id);
        return { ok: true, user: newUser };
      }

      const newUser: LeaderboardUser = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        username: cleanName,
        email: params.email.trim().toLowerCase(),
        country: params.country,
        credits: 3, // 3 free welcome credits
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
      const supabase = getSupabaseClient();

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: params.password,
        });
        if (error || !data.user) {
          return {
            ok: false,
            error: error?.message ?? "Invalid email or password.",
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
            typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      if (error) {
        return { ok: false, error: error.message };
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
        country,
        credits: 3, // 3 free welcome credits
        royalDecree: "Just testing the waters before taking the Crown.",
        badge: null,
        avatarColor:
          AVATAR_GRADIENTS[Math.floor(Math.random() * AVATAR_GRADIENTS.length)],
        isGuest: true,
        updatedAt: Date.now(),
      };

      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("profiles").insert({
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

  const logout = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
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
            .from("profiles")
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
          .from("profiles")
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
    loginWithGoogle,
    guestQuickLogin,
    logout,
    processCreditTopUp,
    updateRoyalDecree,
    resetDemo,
  };
}
