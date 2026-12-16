-- ═══════════════════════════════════════════════════════════════
-- 16 Dec 2026 (c): a thank you gift for our 2025 inaugural members.
-- Everyone whose won coins were taken back by update-2026-12-16b gets that amount back as
-- Naira, as a gift. Each person gets it in their wallet now, a message from @Wanda and a
-- notification. The emails go out from the daily job (api/cron.js), 40 a day, until all are sent.
-- Run once in the Supabase SQL editor. Safe to re-run: nobody gets the gift twice.
-- The last query shows how many people and how much.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.inaugural_gifts (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  naira      integer not null,
  gifted_at  timestamptz not null default now(),
  emailed_at timestamptz,          -- set when the email is sent (or skipped: no email address)
  email_sent boolean not null default false
);
alter table public.inaugural_gifts enable row level security;
drop policy if exists "read own gift" on public.inaugural_gifts;
create policy "read own gift" on public.inaugural_gifts for select to authenticated using (user_id = auth.uid());

-- a message in someone's inbox from the official Wanda account (falls back to another admin)
create or replace function public.wanda_dm(p_user uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare
  admin uuid;
  conv uuid;
begin
  select id into admin from profiles where role = 'admin'
   order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1;
  if admin is null or admin = p_user then return; end if;
  select a.conversation_id into conv from conversation_participants a
    join conversation_participants b on b.conversation_id = a.conversation_id and b.user_id = p_user
   where a.user_id = admin limit 1;
  if conv is null then
    insert into conversations (id) values (gen_random_uuid()) returning id into conv;
    insert into conversation_participants (conversation_id, user_id) values (conv, admin), (conv, p_user);
  end if;
  insert into messages (conversation_id, sender_id, content, is_official) values (conv, admin, p_text, true);
  update conversations set updated_at = now() where id = conv;
end $$;
revoke execute on function public.wanda_dm(uuid, text) from public, anon, authenticated;

do $$
declare
  f record;
  v_first text;
  v_amount text;
  v_balance integer;
begin
  for f in select x.user_id, x.taken from public.coin_conversion_fixes x
            where x.taken > 0 and x.user_id not in (select user_id from public.inaugural_gifts)
  loop
    insert into public.inaugural_gifts (user_id, naira) values (f.user_id, f.taken);
    insert into public.wallets (user_id, coins, xp, lifetime_coins, naira, updated_at) values (f.user_id, 0, 0, 0, f.taken, now())
    on conflict (user_id) do update set naira = wallets.naira + f.taken, updated_at = now()
    returning naira into v_balance;
    insert into public.naira_transactions (user_id, amount, kind, description, balance_after)
    values (f.user_id, f.taken, 'adjust', 'Thank you gift: inaugural member, 2025', v_balance);

    select coalesce(nullif(trim(p.first_name), ''), nullif(split_part(trim(p.full_name), ' ', 1), ''), nullif(p.username, ''), 'there')
      into v_first from public.profiles p where p.id = f.user_id;
    v_first := coalesce(v_first, 'there');
    v_amount := '₦' || to_char(f.taken, 'FM999,999,999');

    begin
      perform public.wanda_dm(f.user_id,
        'Hi ' || v_first || ',' || chr(10) || chr(10) ||
        'You were one of the very first people on Wanda. In 2025 you played our games, explored Lagos with us and helped shape what Wanda is becoming. We haven''t forgotten.' || chr(10) || chr(10) ||
        'As a thank you, we''ve put ' || v_amount || ' in your Wanda wallet. It''s our gift to you as one of our inaugural members.' || chr(10) || chr(10) ||
        'It''s there now, ready to use on Wanda. Thank you for being here from the start.' || chr(10) || chr(10) ||
        'With love,' || chr(10) || 'Matthew and the Wanda team');
    exception when others then
      null; -- the notification and the email still go out
    end;

    insert into public.notifications (user_id, type, title, body, link)
    values (f.user_id, 'info', 'A thank you gift from Wanda 🎁',
            v_amount || ' is in your wallet. Thank you for being one of our inaugural members in 2025.', '/dashboard?tab=wallet');
  end loop;
end $$;

-- The daily job asks for the next people to email: at most p_limit, and nothing if a batch already
-- went out in the last 20 hours, so it stays at one batch a day even if the job runs twice.
create or replace function public.gift_emails_due(p_limit integer default 40)
returns table (user_id uuid, email text, name text, naira integer)
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from inaugural_gifts g where g.email_sent and g.emailed_at > now() - interval '20 hours') then return; end if;
  -- no email address: nothing to send, mark it done
  update inaugural_gifts g set emailed_at = now()
   where g.emailed_at is null and not exists (select 1 from auth.users u where u.id = g.user_id and coalesce(u.email, '') <> '');
  return query
    select g.user_id, u.email::text,
           coalesce(nullif(trim(p.first_name), ''), nullif(split_part(trim(p.full_name), ' ', 1), ''), nullif(p.username, ''), 'there'),
           g.naira
      from inaugural_gifts g
      join auth.users u on u.id = g.user_id
      left join profiles p on p.id = g.user_id
     where g.emailed_at is null
     order by g.naira desc, g.user_id
     limit greatest(1, least(coalesce(p_limit, 40), 100));
end $$;

create or replace function public.gift_emails_sent(p_users uuid[]) returns integer
language sql security definer set search_path = public as $$
  with s as (update inaugural_gifts set emailed_at = now(), email_sent = true
              where user_id = any(p_users) and emailed_at is null returning 1)
  select count(*)::integer from s
$$;
revoke execute on function public.gift_emails_due(integer) from public, anon, authenticated;
revoke execute on function public.gift_emails_sent(uuid[]) from public, anon, authenticated;

-- what happened
select count(*) as people, coalesce(sum(naira), 0) as naira_gifted,
       count(*) filter (where emailed_at is null) as emails_to_send,
       ceil(count(*) filter (where emailed_at is null) / 40.0)::integer as days_of_emails
  from public.inaugural_gifts;
