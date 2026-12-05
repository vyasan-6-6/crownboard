# CrownBoard — Verification & Launch Checklist

## Automated / Code Checks (Done)
- [x] TypeScript type check (`npx tsc --noEmit` — exit code 0)
- [x] Security headers, input sanitization, rate limiting, and error boundaries
- [x] Razorpay-ready server orders, constant-time HMAC-SHA256 webhook verification, and `webhook_events` idempotency
- [x] 4 Policy Pages (`/terms`, `/privacy`, `/refund-policy`, `/contact`)
- [x] Launch credit cap (`#1` starts at 48 credits), 3 system rivals (5-day launch window), dummy-user replacement, `+20` credits per Share, and hand pointer cursor

## Tomorrow's Verification & Manual Steps
1. **Supabase Schema & Realtime:**
   - Run `supabase/schema.sql` in Supabase SQL Editor.
   - Open two browser tabs and verify Top 11 updates live on `profiles` changes.
2. **RLS & Credit Tampering Test:**
   - Verify client-side `profiles.update({ credits: 9999 })` is blocked by `prevent_client_credit_tampering()`.
3. **Google OAuth & Error Redirect Test:**
   - Test `/auth/callback?error=access_denied` → redirects to `/?auth_error=cancelled` with friendly retry toast.
   - Verify Google Login in production URL (`Site URL` & `Redirect URLs` in Supabase + Google Cloud Console).
4. **Webhook & Payment Security Test:**
   - Test invalid `x-razorpay-signature` on `/api/webhooks/razorpay` → returns `401`.
   - Test duplicate `x-razorpay-event-id` / `eventId` → returns duplicate without double-crediting.
   - Test Razorpay Test Mode (`PAYMENT_MODE=test`) with test keys.
5. **Lazy Loading & Policy Pages:**
   - Verify **Add Credits** & **Share** modals load on demand with skeleton fallbacks.
   - Verify `/terms`, `/privacy`, `/refund-policy`, `/contact` and clean footer.
6. **Optional Currency / Region Check (UK / GBP if needed):**
   - Review UK/GBP or other foreign currency rates when ready.
