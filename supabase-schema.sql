-- Supabase Schema for CrownBoard (Shared Real-Time Leaderboard)
-- Run this in your Supabase SQL Editor, then add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.

create table if not exists public.profiles (
  id text primary key,
  username text not null unique,
  email text,
  country text not null default 'US',
  credits integer not null default 3,
  royal_decree text not null default '',
  badge text,
  avatar_color text not null default 'from-amber-400 to-yellow-600',
  is_guest boolean not null default false,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.activity_events (
  id text primary key,
  username text not null,
  country text not null,
  credits_added integer not null,
  new_rank integer not null,
  tier_label text not null,
  mode text not null,
  timestamp bigint not null default (extract(epoch from now()) * 1000)::bigint
);

alter table public.profiles enable row level security;
alter table public.activity_events enable row level security;

create policy "Public read profiles"
  on public.profiles for select
  using (true);

create policy "Public upsert profiles (prototype)"
  on public.profiles for all
  using (true)
  with check (true);

create policy "Public read activity"
  on public.activity_events for select
  using (true);

create policy "Public insert activity (prototype)"
  on public.activity_events for insert
  with check (true);

-- Enable Supabase Realtime so Top 11 shifts live across all connected browsers
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.activity_events;
