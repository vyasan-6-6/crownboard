import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function cleanEnv(val: string | undefined): string {
  return val ? val.trim().replace(/^['"]|['"]$/g, "") : "";
}

let adminClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * Never import this file into Client Components.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const url = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!url || !serviceRoleKey) {
    return null;
  }

  try {
    new URL(url);
  } catch {
    return null;
  }

  if (!adminClient) {
    adminClient = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}
