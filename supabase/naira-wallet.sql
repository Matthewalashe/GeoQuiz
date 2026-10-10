-- ═══════════════════════════════════════════════════════════════
-- Naira wallet: one spendable balance (wallets.coins, in whole Naira).
-- Money in: Paystack top-ups (server only) and capped game rewards.
-- Money out: in-app spending. No withdrawals.
-- Run once in the Supabase SQL editor after game-engine-phase1.sql. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- 1. Transaction types: add 'topup'
alter table public.coin_transactions drop constraint if exists coin_transactions_type_check;
alter table public.coin_transactions add constraint coin_transactions_type_check
  check (type in ('earned', 'spent', 'redeemed', 'topup'));

-- 2. Close a hole in the existing functions: they trusted p_user_id from the caller,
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

-- 3. Game rewards with a server-side daily cap (Naira paid by Wanda, so it's limited)
create or replace function public.wallet_reward(p_amount integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today integer;
  v_cap constant integer := 400;     -- ₦ per user per day from all game rewards
  v_pay integer;
  v_balance integer;
begin
  if v_user is null then return jsonb_build_object('awarded', false, 'reason', 'not_signed_in'); end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100 then return jsonb_build_object('awarded', false, 'reason', 'bad_amount'); end if;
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

-- 4. Spending by the signed-in user
create or replace function public.wallet_spend(p_amount integer, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  return spend_coins(auth.uid(), p_amount, 'spend', left(coalesce(p_reason, 'purchase'), 120));
end;
$$;

-- 5. Paystack top-ups: recorded once per reference, credited by the server only
create table if not exists public.naira_topups (
  reference   text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount      integer not null check (amount > 0),        -- whole Naira
  status      text not null default 'success',
  channel     text,
  created_at  timestamptz not null default now()
);
alter table public.naira_topups enable row level security;
drop policy if exists "users read own topups" on public.naira_topups;
create policy "users read own topups" on public.naira_topups for select to authenticated using (user_id = auth.uid());

create or replace function public.wallet_topup(p_user_id uuid, p_amount integer, p_reference text, p_channel text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into naira_topups (reference, user_id, amount, channel) values (p_reference, p_user_id, p_amount, p_channel)
  on conflict (reference) do nothing;
  if not found then
    select coins into v_balance from wallets where user_id = p_user_id;
    return jsonb_build_object('credited', false, 'reason', 'already_credited', 'new_balance', coalesce(v_balance, 0));
  end if;
  insert into coin_transactions (user_id, amount, type, source, description) values (p_user_id, p_amount, 'topup', 'paystack', 'Wallet top-up ' || p_reference);
  insert into wallets (user_id, coins, xp, lifetime_coins, updated_at) values (p_user_id, p_amount, 0, 0, now())
  on conflict (user_id) do update set coins = wallets.coins + p_amount, updated_at = now()
  returning coins into v_balance;
  return jsonb_build_object('credited', true, 'amount', p_amount, 'new_balance', v_balance);
end;
$$;

revoke execute on function public.wallet_topup(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.wallet_reward(integer, text) to authenticated;
grant execute on function public.wallet_spend(integer, text) to authenticated;
