-- ═══════════════════════════════════════════════════════════════
-- Wanda money: two balances on wallets.
--   coins  — Wanda Coins, the game currency. Earned in games, bought with Naira (₦1 = 10 coins),
--            spent in games. Coins never turn back into Naira.
--   naira  — real money in whole Naira. Added with Paystack (server only), spent on Wanda
--            services (coins, ads, billboards, shops). No withdrawals.
-- Payments to businesses do NOT pass through this wallet: they go through Paystack straight
-- to the business (see supabase/business-payments.sql).
-- Run once in the Supabase SQL editor after game-engine-phase1.sql. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- 1. Coin ledger types: add 'purchased' (coins bought with Naira)
alter table public.coin_transactions drop constraint if exists coin_transactions_type_check;
alter table public.coin_transactions add constraint coin_transactions_type_check
  check (type in ('earned', 'spent', 'redeemed', 'purchased'));

-- 2. Close a hole in the existing coin functions: they trusted p_user_id from the caller,
--    so any signed-in user could credit or drain another user's wallet.
create or replace function public.assert_wallet_owner(p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and (auth.uid() is null or auth.uid() <> p_user_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

do $$
begin
  -- wrap the original bodies: rename once, then expose guarded versions with the same signatures
  if exists (select 1 from pg_proc where proname = 'award_coins' and pronamespace = 'public'::regnamespace)
     and not exists (select 1 from pg_proc where proname = 'award_coins_unchecked') then
    alter function public.award_coins(uuid, text, text, integer, text) rename to award_coins_unchecked;
    revoke execute on function public.award_coins_unchecked(uuid, text, text, integer, text) from public, anon, authenticated;
  end if;
  if exists (select 1 from pg_proc where proname = 'spend_coins' and pronamespace = 'public'::regnamespace)
     and not exists (select 1 from pg_proc where proname = 'spend_coins_unchecked') then
    alter function public.spend_coins(uuid, integer, text, text) rename to spend_coins_unchecked;
    revoke execute on function public.spend_coins_unchecked(uuid, integer, text, text) from public, anon, authenticated;
  end if;
end $$;

create or replace function public.award_coins(p_user_id uuid, p_source text, p_game_type text default null, p_level integer default null, p_desc text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform assert_wallet_owner(p_user_id);
  return award_coins_unchecked(p_user_id, p_source, p_game_type, p_level, p_desc);
end;
$$;

create or replace function public.spend_coins(p_user_id uuid, p_amount integer, p_source text, p_desc text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform assert_wallet_owner(p_user_id);
  if p_amount is null or p_amount <= 0 then return jsonb_build_object('success', false, 'reason', 'bad_amount'); end if;
  return spend_coins_unchecked(p_user_id, p_amount, p_source, p_desc);
end;
$$;

-- 3. Coin rewards from games, capped per day on the server
create or replace function public.wallet_reward(p_amount integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today integer;
  v_cap constant integer := 5000;    -- coins per user per day from game rewards
  v_pay integer;
  v_balance integer;
begin
  if v_user is null then return jsonb_build_object('awarded', false, 'reason', 'not_signed_in'); end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000 then return jsonb_build_object('awarded', false, 'reason', 'bad_amount'); end if;
  select coalesce(sum(amount), 0) into v_today from coin_transactions
   where user_id = v_user and type = 'earned' and source = 'game_reward' and created_at >= date_trunc('day', now());
  v_pay := least(p_amount, greatest(0, v_cap - v_today));
  if v_pay = 0 then
    select coins into v_balance from wallets where user_id = v_user;
    return jsonb_build_object('awarded', false, 'reason', 'daily_cap', 'new_balance', coalesce(v_balance, 0));
  end if;
  insert into coin_transactions (user_id, amount, type, source, description) values (v_user, v_pay, 'earned', 'game_reward', left(coalesce(p_reason, 'game reward'), 120));
  insert into wallets (user_id, coins, xp, lifetime_coins, updated_at) values (v_user, v_pay, 0, v_pay, now())
  on conflict (user_id) do update set coins = wallets.coins + v_pay, lifetime_coins = wallets.lifetime_coins + v_pay, updated_at = now()
  returning coins into v_balance;
  return jsonb_build_object('awarded', true, 'amount', v_pay, 'new_balance', v_balance);
end;
$$;

-- 4. Coin spending by the signed-in user
create or replace function public.wallet_spend(p_amount integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  return spend_coins(auth.uid(), p_amount, 'spend', left(coalesce(p_reason, 'purchase'), 120));
end;
$$;

-- 5. Naira balance and its ledger
alter table public.wallets add column if not exists naira integer not null default 0;
alter table public.wallets drop constraint if exists wallets_naira_check;
alter table public.wallets add constraint wallets_naira_check check (naira >= 0);

create table if not exists public.naira_transactions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount      integer not null,                 -- whole Naira; + in, − out
  kind        text not null check (kind in ('topup', 'buy_coins', 'ad', 'shop', 'refund', 'adjust')),
  reference   text unique,                      -- Paystack reference for top-ups
  channel     text,
  description text,
  balance_after integer,
  created_at  timestamptz not null default now()
);
create index if not exists naira_transactions_user on public.naira_transactions (user_id, created_at desc);
alter table public.naira_transactions enable row level security;
drop policy if exists "users read own naira transactions" on public.naira_transactions;
create policy "users read own naira transactions" on public.naira_transactions for select to authenticated using (user_id = auth.uid());

-- 6. Paystack top-ups: credited once per reference, by the server only (/api/paystack-verify, webhook)
create or replace function public.wallet_topup(p_user_id uuid, p_amount integer, p_reference text, p_channel text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad amount'; end if;
  insert into naira_transactions (user_id, amount, kind, reference, channel, description)
  values (p_user_id, p_amount, 'topup', p_reference, p_channel, 'Wallet top-up')
  on conflict (reference) do nothing;
  if not found then
    select naira into v_balance from wallets where user_id = p_user_id;
    return jsonb_build_object('credited', false, 'reason', 'already_credited', 'new_balance', coalesce(v_balance, 0));
  end if;
  insert into wallets (user_id, coins, xp, lifetime_coins, naira, updated_at) values (p_user_id, 0, 0, 0, p_amount, now())
  on conflict (user_id) do update set naira = wallets.naira + p_amount, updated_at = now()
  returning naira into v_balance;
  update naira_transactions set balance_after = v_balance where reference = p_reference;
  return jsonb_build_object('credited', true, 'amount', p_amount, 'new_balance', v_balance);
end;
$$;

-- 7. Buy Wanda Coins with Naira (one way)
create or replace function public.buy_coins(p_naira integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_rate constant integer := 10;     -- coins per ₦1
  v_naira integer;
  v_coins integer;
begin
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_naira is null or p_naira < 10 or p_naira > 200000 then return jsonb_build_object('success', false, 'reason', 'bad_amount'); end if;
  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < p_naira then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - p_naira, coins = coins + p_naira * v_rate, updated_at = now()
   where user_id = v_user returning naira, coins into v_naira, v_coins;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -p_naira, 'buy_coins', (p_naira * v_rate) || ' Wanda Coins', v_naira);
  insert into coin_transactions (user_id, amount, type, source, description)
  values (v_user, p_naira * v_rate, 'purchased', 'buy_coins', 'Bought with ₦' || p_naira);
  return jsonb_build_object('success', true, 'coins_added', p_naira * v_rate, 'naira', v_naira, 'coins', v_coins);
end;
$$;

revoke execute on function public.wallet_topup(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.wallet_reward(integer, text) to authenticated;
grant execute on function public.wallet_spend(integer, text) to authenticated;
grant execute on function public.buy_coins(integer) to authenticated;

-- 8. The earlier draft of this file created naira_topups; it is replaced by naira_transactions.
drop table if exists public.naira_topups;
