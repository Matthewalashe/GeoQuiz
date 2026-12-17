-- 17 December 2026 (b): the gift withdrawal challenge is now 10 active friends, not 5.
-- Run once in the Supabase SQL editor. Safe to re-run. Requests already made stay as they are.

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

notify pgrst, 'reload schema';
