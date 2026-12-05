-- Supabase Schema for CrownBoard (Production-Hardened Shared Real-Time Leaderboard)
-- Run this in your Supabase SQL Editor.

create table if not exists public.profiles (
  id text primary key,
  username text not null unique,
  email text,
  country text not null default 'US',
  credits integer not null default 3 check (credits >= 0),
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
  credits_added integer not null check (credits_added > 0),
  new_rank integer not null,
  tier_label text not null,
  mode text not null,
  timestamp bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- Server-managed payment orders (created by /api/payments/create-order)
create table if not exists public.payment_orders (
  id text primary key,
  reference_id text not null unique,
  user_id text not null references public.profiles(id) on delete cascade,
  pack_id text not null,
  credits integer not null check (credits > 0),
  mode text not null check (mode in ('poor', 'rich')),
  currency text not null check (currency in ('USD', 'CAD', 'INR', 'AED')),
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled')),
  provider text not null default 'sandbox',
  provider_order_id text,
  provider_payment_id text,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- Strict webhook idempotency log (prevents double-crediting on duplicate/retried webhooks)
create table if not exists public.processed_webhook_events (
  event_id text primary key,
  provider text not null default 'razorpay',
  order_id text,
  processed_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

alter table public.profiles enable row level security;
alter table public.activity_events enable row level security;
alter table public.payment_orders enable row level security;
alter table public.processed_webhook_events enable row level security;

-- Public read for leaderboard & live feed
create policy "Public read profiles"
  on public.profiles for select
  using (true);

create policy "Public read activity"
  on public.activity_events for select
  using (true);

-- Authenticated users can create their initial profile with exactly 3 welcome credits
create policy "Authenticated users create own initial profile"
  on public.profiles for insert
  with check (
    auth.uid()::text = id
    and credits = 3
  );

-- Authenticated users can update their own non-credit profile fields (e.g. royal_decree)
create policy "Users update own profile metadata only"
  on public.profiles for update
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);

-- Block direct client-side tampering with credits or badges (only service_role / server webhook can grant credits)
create or replace function public.prevent_client_credit_tampering()
returns trigger
language plpgsql
security definer
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    if new.credits is distinct from old.credits or new.badge is distinct from old.badge then
      raise exception 'Credits and badges can only be updated by verified server endpoints.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_client_credit_tampering on public.profiles;
create trigger trg_prevent_client_credit_tampering
  before update on public.profiles
  for each row
  execute function public.prevent_client_credit_tampering();

-- Enable Supabase Realtime so Top 11 shifts live across all connected browsers (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'activity_events'
  ) then
    alter publication supabase_realtime add table public.activity_events;
  end if;
end;
$$;
