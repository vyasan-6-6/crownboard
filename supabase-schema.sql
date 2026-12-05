-- Optional Supabase Schema for CrownBoard
-- Run this in your Supabase SQL Editor if you connect NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY.

create table if not exists public.leaderboard_users (
  id text primary key,
  username text not null unique,
  email text,
  country text not null default 'US',
  credits integer not null default 0,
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

alter table public.leaderboard_users enable row level security;
alter table public.activity_events enable row level security;

create policy "Public read leaderboard"
  on public.leaderboard_users for select
  using (true);

create policy "Public upsert leaderboard (prototype)"
  on public.leaderboard_users for all
  using (true)
  with check (true);

create policy "Public read activity"
  on public.activity_events for select
  using (true);

create policy "Public insert activity (prototype)"
  on public.activity_events for insert
  with check (true);
