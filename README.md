# CrownBoard

A fun, competitive, single-page entertainment leaderboard built with **Next.js (App Router)**, **Tailwind CSS**, **Lucide Icons**, and **Supabase** (with automatic `localStorage` fallback so it runs immediately without any API keys).

## Features

- **Tiered Global Leaderboard:**
  - **#1 The Crown:** Hero card with animated gold crown, glow, country flag, credit balance, and editable Royal Decree quote.
  - **#2–#3 Platinum:** Silver/icy-blue shimmer cards.
  - **#4–#6 Emerald:** Emerald-green accented cards.
  - **#7–#11 Bronze:** Warm bronze-accented cards.
  - **#12+ The Contenders:** Compact table below the Top 11.
  - Seeded with 20 realistic dummy users across the US, India, Canada, and UAE.
- **Multi-Currency & "Rich vs. Poor" Credit Flow:**
  - Auto-detected currency selector in the navbar (`USD $`, `CAD CA$`, `INR ₹` with packs starting at ₹20, `AED`).
  - **Poor Mode (50% Off):** Half price + `"Budget Climber"` badge.
  - **Rich Mode (Full Price):** Full price + `"Full Price Flex"` diamond badge.
  - **Instant Test Top-Up:** Simulated prototype checkout structured cleanly for Stripe/Razorpay webhook integration.
- **Viral & Engagement Features:**
  - Sticky personal status bar with one-click rank-climb nudges.
  - Live Activity Ticker showing recent climbs.
  - "Share My Rank" flex card & copyable text generator.
  - Confetti + banner celebration on #1 Crown takeovers.
- **Auth, Safety & Legal:**
  - Email/Password sign-up/sign-in + 1-click Guest Quick-Login.
  - Profanity filter on usernames and Royal Decree quotes.
  - Footer modals for Terms & Conditions, Privacy Policy, Refund Policy, and Contact.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Easy Rebranding

Edit `APP_CONFIG.name` in `src/lib/config.ts` to change the app name everywhere at once.

## Supabase Setup (Shared Real-Time Leaderboard)

1. Create a Supabase project and run `supabase-schema.sql` in the SQL Editor (creates `profiles` and `activity_events` with **Realtime** enabled).
2. In **Authentication → Providers**, enable **Email** and **Google** (optional for Google Login).
3. Copy `.env.example` to `.env.local` and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Every new account receives **+3 free welcome credits** and updates shift the Top 11 live across all connected clients.
