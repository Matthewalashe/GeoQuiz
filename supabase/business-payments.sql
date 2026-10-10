-- ═══════════════════════════════════════════════════════════════
-- Paying businesses with real money: Paystack straight to the business.
-- A business owner connects a bank account once (a Paystack subaccount). Each order is
-- initialised by the server against that subaccount, so the money settles directly in the
-- business's bank account and Wanda keeps its commission. Wanda never holds business money.
-- Written by /api/business-payments and /api/paystack-webhook with the service role.
-- Run once in the Supabase SQL editor. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

alter table public.business_listings add column if not exists accepts_payments boolean not null default false;

create table if not exists public.business_payouts (
  listing_id        uuid primary key references public.business_listings(id) on delete cascade,
  owner_id          uuid not null references auth.users(id) on delete cascade,
  bank_code         text not null,
  bank_name         text,
  account_last4     text not null,
  account_name      text not null,
  subaccount_code   text not null,
  percentage_charge numeric(5,2) not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.business_payouts enable row level security;
drop policy if exists "owners read own payout" on public.business_payouts;
create policy "owners read own payout" on public.business_payouts for select to authenticated using (owner_id = auth.uid());

create table if not exists public.business_orders (
  id          uuid primary key default gen_random_uuid(),
  reference   text not null unique,
  listing_id  uuid not null references public.business_listings(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  buyer_id    uuid not null references auth.users(id) on delete cascade,
  amount      integer not null check (amount > 0),     -- whole Naira charged to the buyer
  commission  integer not null default 0,               -- Wanda's share, whole Naira
  items       jsonb,                                    -- [{ name, price, qty }] when bought from the product list
  note        text,
  status      text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'fulfilled', 'cancelled')),
  channel     text,
  paid_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists business_orders_owner on public.business_orders (owner_id, created_at desc);
create index if not exists business_orders_buyer on public.business_orders (buyer_id, created_at desc);
alter table public.business_orders enable row level security;
drop policy if exists "buyers and owners read orders" on public.business_orders;
create policy "buyers and owners read orders" on public.business_orders for select to authenticated
  using (buyer_id = auth.uid() or owner_id = auth.uid());

-- The business marks a paid order fulfilled (or cancels one that was never paid).
create or replace function public.order_set_status(p_order uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o business_orders;
begin
  select * into o from business_orders where id = p_order for update;
  if o.id is null or o.owner_id <> auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status = 'fulfilled' and o.status = 'paid' then
    update business_orders set status = 'fulfilled', updated_at = now() where id = p_order;
  elsif p_status = 'cancelled' and o.status = 'pending' then
    update business_orders set status = 'cancelled', updated_at = now() where id = p_order;
  else
    return jsonb_build_object('success', false, 'reason', 'bad_transition', 'status', o.status);
  end if;
  return jsonb_build_object('success', true, 'status', p_status);
end;
$$;
grant execute on function public.order_set_status(uuid, text) to authenticated;

-- Notifications for orders and payments (the app already uses some types the original
-- constraint did not list; NOT VALID leaves existing rows alone)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand'
)) not valid;
