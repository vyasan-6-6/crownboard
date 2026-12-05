import { NextResponse } from "next/server";
import { logStructuredError } from "@/lib/errors";
import { getSupabaseClient } from "@/lib/supabase";

/**
 * Handles Google OAuth redirects and maps OAuth errors, cancelled logins,
 * or missing/expired auth codes to a friendly home-page error banner.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const oauthError = url.searchParams.get("error");
  const oauthDesc = url.searchParams.get("error_description");
  const code = url.searchParams.get("code");

  if (oauthError) {
    const reason =
      oauthError === "access_denied"
        ? "cancelled"
        : oauthError === "redirect_uri_mismatch"
        ? "redirect_mismatch"
        : "oauth_failed";

    logStructuredError(
      "GET /auth/callback",
      new Error(`OAuth error=${oauthError}: ${oauthDesc ?? ""}`)
    );

    const target = new URL("/", origin);
    target.searchParams.set("auth_error", reason);
    return NextResponse.redirect(target);
  }

  if (!code) {
    const target = new URL("/", origin);
    target.searchParams.set("auth_error", "missing_code");
    return NextResponse.redirect(target);
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        logStructuredError("GET /auth/callback exchangeCodeForSession", error);
        const target = new URL("/", origin);
        target.searchParams.set("auth_error", "session_expired");
        return NextResponse.redirect(target);
      }
    } catch (err) {
      logStructuredError("GET /auth/callback", err);
      const target = new URL("/", origin);
      target.searchParams.set("auth_error", "oauth_failed");
      return NextResponse.redirect(target);
    }
  }

  return NextResponse.redirect(new URL("/", origin));
}
