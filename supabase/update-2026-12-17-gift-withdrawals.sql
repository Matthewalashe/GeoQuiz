-- ═══════════════════════════════════════════════════════════════
-- 17 Dec 2026: the inaugural gift can be withdrawn to a bank account after a challenge.
--   • Challenge: 10 friends who joined with your invite link and used Wanda (played, RSVP'd,
--     bought, planned a visit, posted an update or created an event).
--   • Then the whole gift (what's left of it in the wallet) can be withdrawn, once.
--   • The money leaves the wallet when you ask; an admin checks the friends are real in the CMS
--     (Gift withdrawals), pays by bank transfer and marks it paid. A rejected request goes back
--     into the wallet.
--   • Only the gift can be withdrawn. Other wallet money still can't.
-- Run once in the Supabase SQL editor. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.gift_withdrawals (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  naira          integer not null check (naira > 0),
  bank_name      text not null,
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  account_name   text not null,
  status         text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  note           text,
  created_at     timestamptz not null default now(),
  decided_at     timestamptz,
  decided_by     uuid references auth.users(id)
);
-- one live request per person; after a rejection (wrong account, say) they can ask again
create unique index if not exists gift_withdrawals_one_live on public.gift_withdrawals (user_id) where status <> 'rejected';
alter table public.gift_withdrawals enable row level security;
drop policy if exists "read own gift withdrawal" on public.gift_withdrawals;
create policy "read own gift withdrawal" on public.gift_withdrawals for select to authenticated using (user_id = auth.uid());

-- a friend counts once they've used Wanda
create or replace function public.friend_is_active(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from jsonb_each_text(campaign_activity(p_user)) where value = 'true')
$$;
revoke execute on function public.friend_is_active(uuid) from public, anon, authenticated;

create or replace function public.gift_friends(p_user uuid) returns table (joined integer, active integer)
language sql stable security definer set search_path = public as $$
  select count(*)::integer, count(*) filter (where friend_is_active(r.referred_id))::integer
    from referrals r where r.referrer_id = p_user
$$;
revoke execute on function public.gift_friends(uuid) from public, anon, authenticated;

-- the wallet card: your gift, how the challenge is going, and your request if you made one
create or replace function public.my_gift_challenge() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  g record;
  f record;
  w record;
  bal integer;
begin
  if me is null then return null; end if;
  select * into g from inaugural_gifts where user_id = me;
  if g.user_id is null then return null; end if;
  select * into f from gift_friends(me);
  select status, naira, created_at, note into w from gift_withdrawals where user_id = me order by created_at desc limit 1;
  select coalesce(naira, 0) into bal from wallets where user_id = me;
  return jsonb_build_object(
    'gift', g.naira,
    'available', least(g.naira, coalesce(bal, 0)),
    'joined', f.joined,
    'active', f.active,
    'needed', 10,
    'code', (select referral_code from profiles where id = me),
    'request', case when w.status is null then null else jsonb_build_object('status', w.status, 'naira', w.naira, 'at', w.created_at, 'note', w.note) end);
end $$;
grant execute on function public.my_gift_challenge() to authenticated;

create or replace function public.request_gift_withdrawal(p_bank text, p_account text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  g record;
  f record;
  bal integer;
  amt integer;
begin
  if me is null then return jsonb_build_object('success', false, 'reason', 'Sign in first.'); end if;
  select * into g from inaugural_gifts where user_id = me;
  if g.user_id is null then return jsonb_build_object('success', false, 'reason', 'There’s no gift on this account.'); end if;
  if exists (select 1 from gift_withdrawals where user_id = me and status <> 'rejected') then return jsonb_build_object('success', false, 'reason', 'You’ve already asked for your gift.'); end if;
  select * into f from gift_friends(me);
  if f.active < 10 then return jsonb_build_object('success', false, 'reason', 'Invite 10 friends who use Wanda first.'); end if;
  p_account := regexp_replace(coalesce(p_account, ''), '\D', '', 'g');
  if p_account !~ '^[0-9]{10}$' then return jsonb_build_object('success', false, 'reason', 'Enter your 10-digit account number.'); end if;
  if length(btrim(coalesce(p_bank, ''))) < 2 or length(btrim(coalesce(p_name, ''))) < 3 then
    return jsonb_build_object('success', false, 'reason', 'Enter your bank and the name on the account.');
  end if;
  select naira into bal from wallets where user_id = me for update;
  amt := least(g.naira, coalesce(bal, 0));
  if amt <= 0 then return jsonb_build_object('success', false, 'reason', 'Your gift has been used on Wanda already.'); end if;
  update wallets set naira = naira - amt, updated_at = now() where user_id = me returning naira into bal;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (me, -amt, 'adjust', 'Gift withdrawal to ' || btrim(p_bank), bal);
  insert into gift_withdrawals (user_id, naira, bank_name, account_number, account_name)
  values (me, amt, left(btrim(p_bank), 60), p_account, left(btrim(p_name), 80));
  return jsonb_build_object('success', true, 'naira', amt, 'balance', bal);
end $$;
grant execute on function public.request_gift_withdrawal(text, text, text) to authenticated;

-- CMS: every request, with the friends behind it so they can be checked
create or replace function public.admin_gift_withdrawals() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', w.id, 'user_id', w.user_id, 'name', coalesce(p.full_name, p.username, 'Someone'), 'username', p.username,
      'email', (select email from auth.users u where u.id = w.user_id),
      'naira', w.naira, 'gift', g.naira, 'bank_name', w.bank_name, 'account_number', w.account_number, 'account_name', w.account_name,
      'status', w.status, 'note', w.note, 'created_at', w.created_at, 'decided_at', w.decided_at,
      'friends', (select coalesce(jsonb_agg(jsonb_build_object(
          'name', coalesce(fp.full_name, fp.username, 'A friend'), 'username', fp.username, 'joined', r.created_at,
          'active', friend_is_active(r.referred_id), 'did', campaign_activity(r.referred_id)) order by r.created_at), '[]'::jsonb)
        from referrals r join profiles fp on fp.id = r.referred_id where r.referrer_id = w.user_id)
    ) order by (w.status = 'pending') desc, w.created_at desc)
    from gift_withdrawals w left join profiles p on p.id = w.user_id left join inaugural_gifts g on g.user_id = w.user_id), '[]'::jsonb);
end $$;
grant execute on function public.admin_gift_withdrawals() to authenticated;

create or replace function public.admin_decide_gift_withdrawal(p_id uuid, p_status text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  w record;
  bal integer;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_status not in ('paid', 'rejected') then return jsonb_build_object('success', false, 'reason', 'Choose paid or rejected.'); end if;
  select * into w from gift_withdrawals where id = p_id for update;
  if w.id is null then return jsonb_build_object('success', false, 'reason', 'Not found.'); end if;
  if w.status <> 'pending' then return jsonb_build_object('success', false, 'reason', 'Already ' || w.status || '.'); end if;
  update gift_withdrawals set status = p_status, note = nullif(btrim(coalesce(p_note, '')), ''), decided_at = now(), decided_by = auth.uid() where id = p_id;
  if p_status = 'rejected' then
    update wallets set naira = naira + w.naira, updated_at = now() where user_id = w.user_id returning naira into bal;
    insert into naira_transactions (user_id, amount, kind, description, balance_after)
    values (w.user_id, w.naira, 'refund', 'Gift withdrawal not approved', bal);
    insert into notifications (user_id, type, title, body, link)
    values (w.user_id, 'info', 'Your gift is back in your wallet',
            coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'We couldn’t approve the withdrawal, so ₦' || to_char(w.naira, 'FM999,999,999') || ' is back in your wallet.'), '/dashboard?tab=wallet');
  else
    insert into notifications (user_id, type, title, body, link)
    values (w.user_id, 'info', 'Your gift is on its way 🎉',
            '₦' || to_char(w.naira, 'FM999,999,999') || ' has been sent to your ' || w.bank_name || ' account.', '/dashboard?tab=wallet');
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.admin_decide_gift_withdrawal(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
