-- Birthdays: a Wanda tradition. People add their birthday (day and month; the year is optional and
-- never shown). On the day, at 7am Lagos time, the daily cron sends each of them a birthday email, a DM
-- from the official @Wanda account and an in-app notification, once a year, and Home shows them a birthday card. Admins can also send the
-- wishes by hand (send-email type "birthday").
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.birthdays (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  year smallint check (year between 1900 and 2100),
  updated_at timestamptz not null default now(),
  constraint birthdays_real_date check (day <= case when month = 2 then 29 when month in (4, 6, 9, 11) then 30 else 31 end)
);
alter table public.birthdays enable row level security;
-- private: only you can see or change your birthday
drop policy if exists "birthdays own" on public.birthdays;
create policy "birthdays own" on public.birthdays for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- one greeting per person per year (the cron and the admin button both go through this)
create table if not exists public.birthday_greetings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  year int not null,
  greeted_on date not null default (now() at time zone 'Africa/Lagos')::date,
  emailed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, year)
);
alter table public.birthday_greetings enable row level security;
drop policy if exists "birthday greetings own" on public.birthday_greetings;
create policy "birthday greetings own" on public.birthday_greetings for select to authenticated using (user_id = auth.uid());

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand', 'event', 'claim', 'reminder', 'birthday'
)) not valid;

-- Greets one person: records this year's greeting and drops the in-app notification. Returns who to
-- email, or nothing if they were already greeted this year.
create or replace function public.greet_birthday(p_user uuid)
returns table (user_id uuid, email text, name text)
language plpgsql security definer set search_path = public as $$
declare
  y int := extract(year from (now() at time zone 'Africa/Lagos'))::int;
  first text;
  admin uuid;
  official boolean;
  conv uuid;
begin
  insert into birthday_greetings (user_id, year) values (p_user, y) on conflict do nothing;
  if not found then return; end if;
  select coalesce(nullif(trim(p.first_name), ''), nullif(split_part(trim(p.full_name), ' ', 1), ''), nullif(p.username, ''), 'there')
    into first from profiles p where p.id = p_user;
  -- a note in their Messages from the official Wanda account (@Wanda, see update-2026-11-04-official-account.sql),
  -- or from Matthew until that account exists
  begin
    select id, lower(username) = 'wanda' into admin, official from profiles where role = 'admin'
      order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1;
    if admin is not null and admin <> p_user then
      select a.conversation_id into conv from conversation_participants a
        join conversation_participants b on b.conversation_id = a.conversation_id and b.user_id = p_user
        where a.user_id = admin limit 1;
      if conv is null then
        insert into conversations (id) values (gen_random_uuid()) returning id into conv;
        insert into conversation_participants (conversation_id, user_id) values (conv, admin), (conv, p_user);
      end if;
      insert into messages (conversation_id, sender_id, content, is_official) values (conv, admin,
        'Happy birthday, ' || first || '! 🎂🎉' || chr(10) || chr(10) ||
        'Everyone at Wanda is celebrating you today. Thank you for being part of our community. We hope this new year brings you good health, big wins and plenty of reasons to smile.' || chr(10) || chr(10) ||
        'Treat yourself today. If you need ideas, there are lovely places, cakes and gifts from Nigerian brands waiting for you on Wanda.' || chr(10) || chr(10) ||
        'Have a beautiful day!' || chr(10) || case when official then 'The Wanda team' else 'Matthew, Wanda' end, true);
      update conversations set updated_at = now() where id = conv;
    end if;
  exception when others then
    null; -- the email and the notification still go out
  end;
  insert into notifications (user_id, type, title, body, link)
  values (p_user, 'birthday', 'Happy birthday, ' || first || '! 🎂',
          'Everyone at Wanda is celebrating you today. Here’s to a beautiful year ahead.', '/');
  return query select p_user, u.email::text, first from auth.users u where u.id = p_user;
end $$;

-- Everyone whose birthday is today in Lagos (29 February birthdays are celebrated on 28 February in
-- other years) and who hasn't been greeted yet this year. Greets them and returns who to email.
create or replace function public.birthdays_today()
returns table (user_id uuid, email text, name text)
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Africa/Lagos')::date;
  leap boolean := extract(day from (date_trunc('year', d) + interval '1 month' + interval '28 days'))::int = 29;
  r record;
begin
  for r in
    select b.user_id from birthdays b
    where (b.month = extract(month from d) and b.day = extract(day from d))
       or (not leap and b.month = 2 and b.day = 29 and extract(month from d) = 2 and extract(day from d) = 28)
  loop
    return query select * from greet_birthday(r.user_id);
  end loop;
end $$;

revoke execute on function public.greet_birthday(uuid) from public, anon, authenticated;
revoke execute on function public.birthdays_today() from public, anon, authenticated;
