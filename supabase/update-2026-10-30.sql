-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-30. Run after update-2026-10-27.sql. Safe to re-run.
--   1. Premium event: ₦30,000, paid once per event.
--   2. Co-admins and door staff must be Wanda users, picked by username (no open invite links).
--   3. Short links for every event (/e/x7k2m); Premium organisers can choose their own word.
--   4. Premium: message all your guests (phone notification and email), up to 5 times per event.
--   5. Premium: the organiser's own "I'm going" picture artwork (dp_style).
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Price ──
insert into public.wanda_prices (key, label, naira, period_days)
values ('event_premium', 'Premium event', 30000, 365)
on conflict (key) do update set naira = 30000, label = 'Premium event';

-- ── 2. Teams are Wanda users ──
-- invites that were sent as open links (email, WhatsApp) and never taken are cancelled
delete from public.event_team where user_id is null;

create or replace function public.event_team_invite(p_event uuid, p_role text, p_username text default null, p_label text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e events; v_user uuid; v_row event_team;
begin
  select * into e from events where id = p_event;
  if e.id is null or e.organizer_id is distinct from auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if p_role not in ('admin', 'door') then return jsonb_build_object('success', false, 'reason', 'bad_role'); end if;
  if (select count(*) from event_team where event_id = p_event) >= 20 then return jsonb_build_object('success', false, 'reason', 'too_many'); end if;
  if nullif(btrim(p_username), '') is null then return jsonb_build_object('success', false, 'reason', 'no_user'); end if;
  select id into v_user from profiles where lower(username) = lower(btrim(ltrim(btrim(p_username), '@')));
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'no_user'); end if;
  if v_user = e.organizer_id then return jsonb_build_object('success', false, 'reason', 'is_you'); end if;
  insert into event_team (event_id, user_id, role, status, invited_label, invited_by)
  values (p_event, v_user, p_role, 'invited', '@' || ltrim(btrim(p_username), '@'), auth.uid())
  on conflict (event_id, user_id) where user_id is not null do update set role = excluded.role
  returning * into v_row;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'event', left('Join the team: ' || e.title, 120),
            display_name(auth.uid()) || ' invited you to help ' || case when p_role = 'admin' then 'run' else 'check guests in at' end || ' this event.',
            '/pass/' || e.slug || '/team?code=' || v_row.invite_code);
  exception when others then null; end;
  return jsonb_build_object('success', true, 'id', v_row.id, 'code', v_row.invite_code, 'slug', e.slug);
end $$;

-- an invite can only be accepted by the signed-in person it was sent to
create or replace function public.event_team_accept(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t event_team; e events;
begin
  if auth.uid() is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select * into t from event_team where invite_code = p_code for update;
  if t.id is null or t.user_id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if t.user_id <> auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_yours'); end if;
  select * into e from events where id = t.event_id;
  update event_team set status = 'active', invite_code = null where id = t.id;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (e.organizer_id, 'event', left(display_name(auth.uid()) || ' joined your team', 120), e.title, '/pass/' || e.slug || '/manage');
  exception when others then null; end;
  return jsonb_build_object('success', true, 'slug', e.slug, 'role', t.role, 'title', e.title);
end $$;

-- ── 3. Short links, and the "I'm going" artwork ──
alter table public.events add column if not exists short_code text;
alter table public.events add column if not exists dp_style jsonb;  -- { image, x, y, r }: the photo circle on the organiser's artwork
create unique index if not exists events_short_code on public.events (short_code) where short_code is not null;

create or replace function public.new_short_code() returns text
language plpgsql volatile set search_path = public as $$
declare v text; abc constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
begin
  loop
    select string_agg(substr(abc, 1 + floor(random() * length(abc))::int, 1), '') into v from generate_series(1, 5);
    exit when not exists (select 1 from events where short_code = v);
  end loop;
  return v;
end $$;

create or replace function public.event_short_code() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.short_code is null then new.short_code := new_short_code(); end if;
  return new;
end $$;
drop trigger if exists trg_event_short_code on public.events;
create trigger trg_event_short_code before insert on public.events
  for each row execute function public.event_short_code();

do $$
declare r record;
begin
  for r in select id from events where short_code is null loop
    update events set short_code = new_short_code() where id = r.id;
  end loop;
end $$;

-- only payment switches Premium on, and only event_set_short changes a short link
create or replace function public.guard_event_premium() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then
    return new;
  end if;
  if tg_op = 'INSERT' then new.premium := false; new.premium_at := null; new.short_code := new_short_code();
  else new.premium := old.premium; new.premium_at := old.premium_at; new.short_code := old.short_code; end if;
  return new;
end $$;

-- Premium: choose your own word (visitnaija.online/e/lagosjazz)
create or replace function public.event_set_short(p_event uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e events; v text := lower(btrim(coalesce(p_code, '')));
begin
  perform set_config('wanda.trusted', '1', true);
  select * into e from events where id = p_event;
  if e.id is null or e.organizer_id is distinct from auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if not e.premium then return jsonb_build_object('success', false, 'reason', 'not_premium'); end if;
  if v !~ '^[a-z0-9][a-z0-9-]{2,29}$' then return jsonb_build_object('success', false, 'reason', 'bad_code'); end if;
  if exists (select 1 from events where short_code = v and id <> e.id) then return jsonb_build_object('success', false, 'reason', 'taken'); end if;
  update events set short_code = v where id = e.id;
  return jsonb_build_object('success', true, 'code', v);
end $$;
grant execute on function public.event_set_short(uuid, text) to authenticated;

-- ── Buying Premium (₦30,000 once; the notice points to the new manage page) ──
create or replace function public.buy_event_premium(p_event uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); e events; p wanda_prices; v_naira integer;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  select * into e from events where id = p_event for update;
  if e.id is null or e.organizer_id <> v_user then return jsonb_build_object('success', false, 'reason', 'not_organiser'); end if;
  if e.premium then return jsonb_build_object('success', true, 'already', true); end if;
  select * into p from wanda_prices where key = 'event_premium';
  if p.key is null then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < p.naira then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'needed', p.naira, 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - p.naira, updated_at = now() where user_id = v_user returning naira into v_naira;
  update events set premium = true, premium_at = now() where id = e.id;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -p.naira, 'verified', p.label || ': ' || e.title, v_naira);
  insert into notifications (user_id, type, title, body, link)
  values (v_user, 'billing', 'Your event is Premium', e.title || ' now has the gold mark, a featured spot, charts and exports, guest messages, a custom link and “I’m going” pictures.', '/pass/' || e.slug || '/manage?tab=premium');
  return jsonb_build_object('success', true, 'naira', v_naira);
end $$;
grant execute on function public.buy_event_premium(uuid) to authenticated;

-- ── 4. Message all guests ──
create table if not exists public.event_broadcasts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  sent_by uuid references auth.users(id) on delete set null,
  message text not null,
  recipients integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.event_broadcasts enable row level security;
drop policy if exists "event team reads broadcasts" on public.event_broadcasts;
create policy "event team reads broadcasts" on public.event_broadcasts for select to authenticated
  using (public.is_event_staff(event_id, 'admin'));

-- called by the server (/api/send-email): checks the sender, notifies Wanda users, returns the emails to send to
create or replace function public.event_broadcast(p_event uuid, p_user uuid, p_message text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e events; v_msg text := left(btrim(coalesce(p_message, '')), 1000); v_emails text[]; v_users uuid[]; v_used integer;
begin
  select * into e from events where id = p_event;
  if e.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if e.organizer_id is distinct from p_user and not exists (select 1 from event_team where event_id = p_event and user_id = p_user and status = 'active' and role = 'admin') then
    return jsonb_build_object('success', false, 'reason', 'not_allowed');
  end if;
  if not e.premium then return jsonb_build_object('success', false, 'reason', 'not_premium'); end if;
  if length(v_msg) < 2 then return jsonb_build_object('success', false, 'reason', 'empty'); end if;
  select count(*) into v_used from event_broadcasts where event_id = p_event;
  if v_used >= 5 then return jsonb_build_object('success', false, 'reason', 'limit'); end if;
  select array_agg(distinct r.user_id) filter (where r.user_id is not null),
         array_agg(distinct lower(coalesce(nullif(btrim(r.guest_email), ''), u.email))) filter (where coalesce(nullif(btrim(r.guest_email), ''), u.email) is not null)
    into v_users, v_emails
    from event_rsvps r left join auth.users u on u.id = r.user_id
   where r.event_id = p_event and r.status = 'interested' and coalesce(r.approval_status, 'approved') = 'approved';
  insert into event_broadcasts (event_id, sent_by, message, recipients) values (p_event, p_user, v_msg, coalesce(array_length(v_emails, 1), 0));
  if v_users is not null then
    insert into notifications (user_id, type, title, body, link)
    select x, 'event', left(e.title, 120), left(v_msg, 300), '/pass/' || e.slug from unnest(v_users) x;
  end if;
  return jsonb_build_object('success', true, 'emails', coalesce(to_jsonb(v_emails), '[]'::jsonb), 'title', e.title, 'slug', e.slug, 'image_url', e.image_url, 'left', 4 - v_used);
end $$;
revoke execute on function public.event_broadcast(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.event_broadcast(uuid, uuid, text) to service_role;
