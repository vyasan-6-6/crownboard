-- Supabase Schema for CrownBoard (Production-Ready)
-- Paste this entire script into your Supabase SQL Editor and click Run.

create table if not exists public.profiles (
  id text primary key,
  username text not null unique,
  email text,
  country_code text not null default 'US',
  credits integer not null default 3 check (credits >= 0),
  badge text,
  royal_decree text not null default '',
  avatar_color text not null default 'from-amber-400 to-yellow-600',
  is_guest boolean not null default false,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.transactions (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  credits_added integer not null check (credits_added > 0),
  mode text not null check (mode in ('poor', 'rich')),
  currency text not null check (currency in ('USD', 'CAD', 'INR', 'AED')),
  amount numeric(12, 2) not null check (amount > 0),
  razorpay_order_id text,
  razorpay_payment_id text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled')),
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.webhook_events (
  event_id text primary key,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.activity_events (
  id text primary key,
  username text not null,
  country_code text not null default 'US',
  credits_added integer not null check (credits_added > 0),
  new_rank integer not null,
  tier_label text not null,
  mode text not null,
  timestamp bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.webhook_events enable row level security;
alter table public.activity_events enable row level security;

-- Profiles: public read, authenticated insert (with 3 welcome credits), own-row update only
drop policy if exists "Public read profiles" on public.profiles;
create policy "Public read profiles"
  on public.profiles for select
  using (true);

drop policy if exists "Authenticated users create own initial profile" on public.profiles;
create policy "Authenticated users create own initial profile"
  on public.profiles for insert
  with check (
    auth.uid()::text = id
    and credits = 3
  );

drop policy if exists "Users update own profile metadata only" on public.profiles;
create policy "Users update own profile metadata only"
  on public.profiles for update
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);

-- Transactions: users can only read their own rows; only service_role writes
drop policy if exists "Users read own transactions" on public.transactions;
create policy "Users read own transactions"
  on public.transactions for select
  using (auth.uid()::text = user_id);

-- Activity feed: public read
drop policy if exists "Public read activity" on public.activity_events;
create policy "Public read activity"
  on public.activity_events for select
  using (true);

-- Trigger: block client-side tampering with credits or badge
create or replace function public.prevent_client_credit_tampering()
returns trigger
language plpgsql
security definer
as $$
begin
  if coalesce(auth.role(), current_setting('request.jwt.claim.role', true)) is distinct from 'service_role' then
    if new.credits is distinct from old.credits or new.badge is distinct from old.badge then
      raise exception 'Credits and badges can only be modified by verified server endpoints.';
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

-- Atomic credit increment function for verified server/webhook calls
create or replace function public.increment_user_credits(
  p_user_id text,
  p_credits integer,
  p_badge text
)
returns public.profiles
language plpgsql
security definer
as $$
declare
  updated_row public.profiles;
begin
  update public.profiles
  set
    credits = credits + p_credits,
    badge = p_badge,
    updated_at = (extract(epoch from now()) * 1000)::bigint
  where id = p_user_id
  returning * into updated_row;

  return updated_row;
end;
$$;

-- Enable Supabase Realtime on profiles and activity_events (idempotent)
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
