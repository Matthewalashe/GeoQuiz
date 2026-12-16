-- ═══════════════════════════════════════════════════════════════
-- 16 Dec 2026: Wanda Coins and Deals are retired.
--   1. Every coin balance becomes Naira wallet credit at ₦1 = 10 coins (rounded down), once per person.
--   2. Shops with a paid deal still running get the unused days back in their wallet.
--   3. Coins can't be earned or bought any more, and deals can't be bought.
--   4. The Play page ranks people by XP (my_xp_rank), not coins.
-- Run once in the Supabase SQL editor. Safe to re-run: nobody is credited twice.
-- The last query shows what was converted and refunded.
-- ═══════════════════════════════════════════════════════════════

-- who was converted, and for how much (also what makes a second run do nothing)
create table if not exists public.coin_conversions (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  coins        integer not null,
  naira        integer not null,
  converted_at timestamptz not null default now()
);
alter table public.coin_conversions enable row level security;
drop policy if exists "read own coin conversion" on public.coin_conversions;
create policy "read own coin conversion" on public.coin_conversions for select to authenticated using (user_id = auth.uid());

create table if not exists public.deal_refunds (
  listing_id  uuid primary key references public.business_listings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  naira       integer not null,
  days_left   integer not null,
  refunded_at timestamptz not null default now()
);
alter table public.deal_refunds enable row level security;

-- 1. coins → wallet credit
do $$
declare
  w record;
  v_naira integer;
  v_balance integer;
begin
  for w in select user_id, coins from public.wallets
            where coins > 0 and user_id not in (select user_id from public.coin_conversions)
            for update
  loop
    v_naira := w.coins / 10; -- whole Naira, rounded down
    insert into public.coin_conversions (user_id, coins, naira) values (w.user_id, w.coins, v_naira);
    update public.wallets set coins = 0, naira = naira + v_naira, updated_at = now()
     where user_id = w.user_id returning naira into v_balance;
    insert into public.coin_transactions (user_id, amount, type, source, description)
    values (w.user_id, w.coins, 'redeemed', 'conversion', 'Converted to wallet credit');
    if v_naira > 0 then
      insert into public.naira_transactions (user_id, amount, kind, description, balance_after)
      values (w.user_id, v_naira, 'adjust', 'Wanda Coins converted to wallet credit (' || w.coins || ' coins)', v_balance);
      insert into public.notifications (user_id, type, title, body, link)
      values (w.user_id, 'billing', 'Your coins are now wallet credit',
              '₦' || to_char(v_naira, 'FM999,999,999') || ' is in your wallet, ready to spend on Wanda.', '/dashboard?tab=wallet');
    end if;
  end loop;
end $$;

-- 2. deals: the unused part of a paid deal goes back to the shop owner, capped at what they paid
do $$
declare
  l record;
  v_price integer := coalesce((select naira from public.wanda_prices where key = 'deal'), 2000);
  v_days integer;
  v_paid integer;
  v_refund integer;
  v_balance integer;
begin
  for l in select id, name, submitted_by, deal_until from public.business_listings
            where deal_until > now() and submitted_by is not null
              and id not in (select listing_id from public.deal_refunds)
  loop
    v_days := ceil(extract(epoch from (l.deal_until - now())) / 86400)::integer;
    select coalesce(sum(-amount), 0) into v_paid from public.naira_transactions
     where user_id = l.submitted_by and kind = 'ad' and amount < 0
       and description ilike 'Deal on Wanda%' and description like '%: ' || l.name;
    v_refund := least(floor(v_days * v_price / 7.0)::integer, v_paid);
    insert into public.deal_refunds (listing_id, user_id, naira, days_left) values (l.id, l.submitted_by, greatest(v_refund, 0), v_days);
    if v_refund > 0 then
      insert into public.wallets (user_id, coins, xp, lifetime_coins, naira, updated_at) values (l.submitted_by, 0, 0, 0, v_refund, now())
      on conflict (user_id) do update set naira = wallets.naira + v_refund, updated_at = now()
      returning naira into v_balance;
      insert into public.naira_transactions (user_id, amount, kind, description, balance_after)
      values (l.submitted_by, v_refund, 'refund', 'Deal ended early: ' || l.name || ' (' || v_days || ' days)', v_balance);
      insert into public.notifications (user_id, type, title, body, link)
      values (l.submitted_by, 'billing', 'Deals have ended on Wanda',
              '₦' || to_char(v_refund, 'FM999,999,999') || ' for the unused days of your deal on ' || l.name || ' is back in your wallet.', '/dashboard?tab=wallet');
    end if;
  end loop;
end $$;
update public.business_listings set deal_until = null where deal_until is not null;
-- no more deals for sale: buy_extra answers 'unknown_service'
delete from public.wanda_prices where key = 'deal';

-- 3. coins stay at zero from now on (game rewards, daily bonuses and fast facts no longer add any)
create or replace function public.wallets_no_coins() returns trigger
language plpgsql as $$
begin
  new.coins := 0;
  return new;
end $$;
drop trigger if exists trg_wallets_no_coins on public.wallets;
create trigger trg_wallets_no_coins before insert or update on public.wallets
  for each row execute function public.wallets_no_coins();
-- nobody can spend Naira on coins any more
revoke execute on function public.buy_coins(integer) from authenticated, anon, public;
-- and the old coin earning and spending calls are closed
do $$
declare f text;
begin
  foreach f in array array['public.wallet_reward(integer, text)', 'public.wallet_spend(integer, text)', 'public.fast_fact_answer(text, boolean)'] loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from authenticated, anon, public', f);
    end if;
  end loop;
end $$;

-- 4. rank on the Play page: by XP, like the leaderboard
create or replace function public.my_xp_rank() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p.id is null then null else jsonb_build_object(
    'rank', (select count(*) from profiles o where coalesce(o.total_xp, 0) > coalesce(p.total_xp, 0)) + 1,
    'xp', coalesce(p.total_xp, 0)) end
  from (select auth.uid() uid) me left join profiles p on p.id = me.uid
$$;
grant execute on function public.my_xp_rank() to authenticated;

-- what happened
select 'coins converted' as what, count(*) as people, coalesce(sum(coins), 0) as coins, coalesce(sum(naira), 0) as naira from public.coin_conversions
union all
select 'deal days refunded', count(*), null, coalesce(sum(naira), 0) from public.deal_refunds;
