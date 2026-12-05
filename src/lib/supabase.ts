import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function normalizeEnvValue(val: string | undefined): string {
  if (!val) return "";
  return val.trim().replace(/^['"]|['"]$/g, "");
}

function isValidHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const supabaseUrl = normalizeEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = normalizeEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const isSupabaseConfigured =
  isValidHttpUrl(supabaseUrl) && supabaseAnonKey.length > 0;

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    if (supabaseUrl && !isValidHttpUrl(supabaseUrl)) {
      console.warn(
        "[CrownBoard] Invalid NEXT_PUBLIC_SUPABASE_URL (must start with https://). Falling back to Local Demo Mode."
      );
    }
    return null;
  }
  if (!cachedClient) {
    try {
      cachedClient = createClient(supabaseUrl, supabaseAnonKey);
    } catch (err) {
      console.warn("[CrownBoard] Failed to initialize Supabase client:", err);
      return null;
    }
  }
  return cachedClient;
}
