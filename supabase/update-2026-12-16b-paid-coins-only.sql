-- ═══════════════════════════════════════════════════════════════
-- 16 Dec 2026 (b): only coins people PAID for become wallet credit.
-- update-2026-12-16-coins-and-deals.sql converted every coin, won or bought.
-- This keeps each person's credit up to the Naira they spent buying coins and
-- takes back the rest (never below a zero balance). The coin notice is fixed to match.
-- Run once in the Supabase SQL editor. Safe to re-run: nobody is corrected twice.
-- The last query shows what was kept and taken back.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.coin_conversion_fixes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  credited   integer not null,  -- what the first run added
  paid       integer not null,  -- Naira this person spent buying coins
  kept       integer not null,  -- credit they keep
  taken      integer not null,  -- taken back now
  fixed_at   timestamptz not null default now()
);
alter table public.coin_conversion_fixes enable row level security;

do $$
declare
  c record;
  v_paid integer;
  v_keep integer;
  v_take integer;
  v_balance integer;
  v_seen boolean;
begin
  for c in select cc.user_id, cc.naira from public.coin_conversions cc
            where cc.naira > 0 and cc.user_id not in (select user_id from public.coin_conversion_fixes)
  loop
    select coalesce(sum(-amount), 0) into v_paid from public.naira_transactions
     where user_id = c.user_id and kind = 'buy_coins' and amount < 0;
    v_keep := least(c.naira, v_paid);
    select naira into v_balance from public.wallets where user_id = c.user_id for update;
    v_take := greatest(least(c.naira - v_keep, coalesce(v_balance, 0)), 0);
    insert into public.coin_conversion_fixes (user_id, credited, paid, kept, taken)
    values (c.user_id, c.naira, v_paid, v_keep, v_take);
    if c.naira = v_keep then continue; end if;  -- all of it was paid for: nothing to change

    if v_take > 0 then
      update public.wallets set naira = naira - v_take, updated_at = now()
       where user_id = c.user_id returning naira into v_balance;
      insert into public.naira_transactions (user_id, amount, kind, description, balance_after)
      values (c.user_id, -v_take, 'adjust', 'Correction: only bought coins become credit', v_balance);
    end if;

    -- the first notice said the wrong amount: drop it if unread, otherwise say what changed
    select coalesce(bool_or(read), false) into v_seen from public.notifications
     where user_id = c.user_id and title = 'Your coins are now wallet credit';
    delete from public.notifications
     where user_id = c.user_id and title = 'Your coins are now wallet credit' and not coalesce(read, false);
    if v_keep > 0 then
      insert into public.notifications (user_id, type, title, body, link)
      values (c.user_id, 'billing', 'Your coins are now wallet credit',
              '₦' || to_char(v_keep, 'FM999,999,999') || ' for the coins you bought is in your wallet.', '/dashboard?tab=wallet');
    elsif v_seen then
      insert into public.notifications (user_id, type, title, body, link)
      values (c.user_id, 'billing', 'Coin credit corrected',
              'Only coins bought with Naira become wallet credit, so the earlier credit has been removed.', '/dashboard?tab=wallet');
    end if;
  end loop;
end $$;

-- what happened
select count(*) filter (where taken > 0 or kept < credited) as people_corrected,
       coalesce(sum(credited), 0) as first_credited,
       coalesce(sum(kept), 0) as kept,
       coalesce(sum(taken), 0) as taken_back,
       coalesce(sum(credited - kept - taken), 0) as already_spent_not_recovered
  from public.coin_conversion_fixes;
