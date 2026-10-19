-- ═══════════════════════════════════════════════════════════════
-- Update for 18 October 2026. Safe to re-run.
--   1. The public "media" bucket takes every picture type phones produce, short videos and PDFs
--      (gallery menus), up to 50MB. Fixes "mime type ... is not supported" on uploads.
--   2. A private "documents" bucket for business papers (CAC certificates). Only the owner and
--      Wanda staff can open them; they are no longer public links.
-- ═══════════════════════════════════════════════════════════════

update storage.buckets
   set allowed_mime_types = array[
         'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/heif', 'image/svg+xml',
         'video/mp4', 'video/quicktime', 'video/webm', 'application/pdf'],
       file_size_limit = 52428800
 where id = 'media';

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('documents', 'documents', false,
        array['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'], 20971520)
on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types, file_size_limit = excluded.file_size_limit;

-- files live in a folder named after the uploader: <user id>/cac_....pdf
drop policy if exists "documents_insert_own" on storage.objects;
create policy "documents_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents_read_own_or_staff" on storage.objects;
create policy "documents_read_own_or_staff" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "documents_delete_own" on storage.objects;
create policy "documents_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ═══════════════════════════════════════════════════════════════
-- 3. Claim a place (like "Own this business?" on Google Maps)
--    Someone who runs a place Wanda lists asks to claim it and sends proof. Wanda staff review it;
--    on approval the place becomes their shop (photos, pin and details carried over) and the old
--    place link forwards to the shop.
-- ═══════════════════════════════════════════════════════════════
alter table public.cms_listings add column if not exists claimed_listing_id uuid;
alter table public.cms_listings add column if not exists claimed_at timestamptz;

create table if not exists public.place_claims (
  id          uuid primary key default gen_random_uuid(),
  place_id    text not null references public.cms_listings(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role        text not null default 'owner' check (role in ('owner', 'manager', 'staff', 'agency')),
  full_name   text not null check (length(btrim(full_name)) >= 2),
  phone       text,
  email       text,
  method      text not null default 'document' check (method in ('document', 'storefront', 'website')),
  proof_url   text,
  note        text check (length(note) <= 1000),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  review_note text,
  listing_id  uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists place_claims_one_open on public.place_claims (place_id, user_id) where status = 'pending';
create index if not exists place_claims_status on public.place_claims (status, created_at desc);

alter table public.place_claims enable row level security;
drop policy if exists "claim as yourself" on public.place_claims;
create policy "claim as yourself" on public.place_claims for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and reviewed_by is null and listing_id is null
              and not exists (select 1 from public.cms_listings c where c.id = place_id and c.claimed_listing_id is not null));
drop policy if exists "see your claims, staff see all" on public.place_claims;
create policy "see your claims, staff see all" on public.place_claims for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "withdraw your claim" on public.place_claims;
create policy "withdraw your claim" on public.place_claims for update to authenticated
  using (user_id = auth.uid() and status = 'pending') with check (user_id = auth.uid() and status = 'withdrawn');

-- where an old place link should go once it has been claimed (archived places aren't public)
create or replace function public.place_claimed_to(p_place text) returns uuid
language sql stable security definer set search_path = public as $$
  select claimed_listing_id from cms_listings where id = p_place
$$;
grant execute on function public.place_claimed_to(text) to anon, authenticated;

-- staff approve or reject; approval makes the shop from the place
create or replace function public.place_claim_review(p_claim uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c place_claims;
  p cms_listings;
  v_id uuid;
  v_type text;
begin
  if not public.is_admin() then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if p_decision not in ('approved', 'rejected') then return jsonb_build_object('success', false, 'reason', 'bad_decision'); end if;
  select * into c from place_claims where id = p_claim for update;
  if c.id is null or c.status <> 'pending' then return jsonb_build_object('success', false, 'reason', 'not_pending'); end if;
  select * into p from cms_listings where id = c.place_id for update;

  if p_decision = 'rejected' then
    update place_claims set status = 'rejected', review_note = left(p_note, 500), reviewed_by = auth.uid(), reviewed_at = now() where id = c.id;
    begin
      insert into notifications (user_id, type, title, body, icon, link)
      values (c.user_id, 'claim', left('Claim not approved: ' || p.name, 120), coalesce(left(p_note, 200), 'We couldn’t confirm you run this place. Reply with more proof to try again.'), '', '/explore/' || p.id);
    exception when others then null; end;
    return jsonb_build_object('success', true, 'status', 'rejected');
  end if;

  if p.claimed_listing_id is not null then return jsonb_build_object('success', false, 'reason', 'already_claimed'); end if;
  insert into business_listings (name, category, subcategory, area, phone, whatsapp, website, instagram, hours, description, status, submitted_by, listing_type)
  values (p.name, p.category, p.subcategory, p.area, coalesce(c.phone, p.phone), p.whatsapp, p.website, p.instagram, p.hours, p.description, 'approved', c.user_id, 'business')
  returning id into v_id;
  -- columns added by later updates (pin, photos) are copied when they exist
  begin execute 'update business_listings set lat = $1, lng = $2 where id = $3' using p.lat, p.lng, v_id; exception when others then null; end;
  select data_type into v_type from information_schema.columns where table_schema = 'public' and table_name = 'business_listings' and column_name = 'photos';
  begin
    if v_type = 'ARRAY' then execute 'update business_listings set photos = $1 where id = $2' using p.photos, v_id;
    elsif v_type = 'jsonb' then execute 'update business_listings set photos = to_jsonb($1) where id = $2' using p.photos, v_id;
    elsif v_type is not null then execute 'update business_listings set photos = $1 where id = $2' using to_jsonb(p.photos)::text, v_id;
    end if;
  exception when others then null; end;

  update cms_listings set claimed_listing_id = v_id, claimed_at = now(), status = 'archived' where id = p.id;
  update place_claims set status = 'approved', listing_id = v_id, review_note = left(p_note, 500), reviewed_by = auth.uid(), reviewed_at = now() where id = c.id;
  update place_claims set status = 'rejected', review_note = 'Another claim for this place was approved.', reviewed_by = auth.uid(), reviewed_at = now()
   where place_id = p.id and status = 'pending' and id <> c.id;
  begin
    insert into notifications (user_id, type, title, body, icon, link)
    values (c.user_id, 'claim', left('You now manage ' || p.name, 120), 'Your claim was approved. Add your logo, prices and opening hours.', '', '/business/' || v_id);
  exception when others then null; end;
  return jsonb_build_object('success', true, 'status', 'approved', 'listing_id', v_id);
end $$;
revoke execute on function public.place_claim_review(uuid, text, text) from public, anon;
grant execute on function public.place_claim_review(uuid, text, text) to authenticated;

-- ═══════════════════════════════════════════════════════════════
-- 4. Photo sizes, GIFs and stickers (like X)
--    image_meta: [{ w, h }] for each photo of an update, so the feed keeps the right space before
--    the picture loads. media: { type: 'gif' | 'sticker', url, w, h, label } on comments and messages.
-- ═══════════════════════════════════════════════════════════════
alter table public.seller_posts add column if not exists image_meta jsonb;
alter table public.post_comments add column if not exists media jsonb;
alter table public.messages add column if not exists media jsonb;
alter table public.post_comments drop constraint if exists post_comments_media_check;
alter table public.post_comments add constraint post_comments_media_check
  check (media is null or (media->>'type' in ('gif', 'sticker') and (media->>'url') ~ '^(https://|/stickers/)'));
alter table public.messages drop constraint if exists messages_media_check;
alter table public.messages add constraint messages_media_check
  check (media is null or (media->>'type' in ('gif', 'sticker') and (media->>'url') ~ '^(https://|/stickers/)'));

-- ═══════════════════════════════════════════════════════════════
-- 5. Phone notifications (Web Push), like X
--    Each phone or computer that allows notifications saves a subscription here. When a notification
--    row is added (or a chat's notification is refreshed by a new message), the database asks
--    /api/notify to push it; that endpoint reads the row itself and marks it pushed, so it's sent once.
-- ═══════════════════════════════════════════════════════════════
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  device     text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.notifications add column if not exists pushed_at timestamptz;

create or replace function public.push_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.pushed_at is null and exists (select 1 from push_subscriptions where user_id = new.user_id) then
    perform net.http_post(
      url := 'https://visitnaija.online/api/notify',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  end if;
  return new;
exception when others then return new; -- a push problem never blocks the notification itself
end $$;
drop trigger if exists trg_push_notification on public.notifications;
create trigger trg_push_notification after insert or update of created_at on public.notifications
  for each row execute function public.push_notification();

-- every new chat message reaches the phone: refresh the unread notification (same tag, so the phone
-- shows the latest message instead of stacking) or add one
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; v_body text;
begin
  if new.is_official then return new; end if;
  v_body := case when new.media is not null then (case when new.media->>'type' = 'gif' then 'sent a GIF' else 'sent a sticker' end) else left(new.content, 140) end;
  for r in select user_id from conversation_participants where conversation_id = new.conversation_id and user_id <> new.sender_id loop
    update notifications set body = v_body, created_at = now(), pushed_at = null
     where user_id = r.user_id and type = 'message' and read = false and link = '/messages/' || new.conversation_id;
    if not found then
      insert into notifications (user_id, type, title, body, link)
      values (r.user_id, 'message', 'New message from ' || display_name(new.sender_id), v_body, '/messages/' || new.conversation_id);
    end if;
  end loop;
  return new;
end; $$;

-- ═══════════════════════════════════════════════════════════════
-- 6. Events: reminders on your phone, emailed passes, and notification types
-- ═══════════════════════════════════════════════════════════════
-- claim decisions and reminders were missing from the allowed types (their notifications were dropped)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand', 'event', 'claim', 'reminder'
)) not valid;

-- a guest's pass is emailed once, right after they RSVP or buy (see /api/send-email rsvp_pass)
alter table public.event_rsvps add column if not exists pass_emailed_at timestamptz;
-- appointments: minutes before to remind you (null = no reminder)
alter table public.events add column if not exists remind_before integer check (remind_before is null or remind_before between 0 and 10080);

create table if not exists public.event_reminders_sent (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id  uuid not null,
  kind     text not null,
  sent_at  timestamptz not null default now(),
  primary key (event_id, user_id, kind)
);
alter table public.event_reminders_sent enable row level security; -- server only

-- when it starts, in Lagos: the local day of start_date plus start_time (all-day events count from 9 AM)
create or replace function public.event_starts_at(e events) returns timestamptz
language sql stable as $$
  select ((((e).start_date at time zone 'Africa/Lagos')::date
           + coalesce(case when (e).start_time ~ '^\d{1,2}:\d{2}' then substring((e).start_time from '^\d{1,2}:\d{2}')::time end, time '09:00'))
          at time zone 'Africa/Lagos')
$$;

-- every 5 minutes: appointments at the time you chose; events you're going to a day and an hour before
create or replace function public.send_event_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; v_when text;
begin
  -- appointments
  for r in
    select e.*, event_starts_at(e) as at from events e
     where e.kind = 'appointment' and e.status = 'published' and e.remind_before is not null
       and e.start_date > now() - interval '2 days' and e.start_date < now() + interval '9 days'
  loop
    if r.at - make_interval(mins => r.remind_before) <= now() and r.at > now() - interval '15 minutes' then
      insert into event_reminders_sent (event_id, user_id, kind) values (r.id, r.organizer_id, 'appt') on conflict do nothing;
      if found then
        v_when := case when r.remind_before = 0 or r.at <= now() then 'Now'
                       when r.remind_before >= 1440 then 'Tomorrow, ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM')
                       else 'At ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM') end;
        insert into notifications (user_id, type, title, body, link)
        values (r.organizer_id, 'reminder', left(r.title, 120), v_when || coalesce(' · ' || r.venue_name, ''), '/pass/calendar');
        n := n + 1;
      end if;
    end if;
  end loop;

  -- events you're going to (approved, signed-in guests)
  for r in
    select e.id, e.title, e.slug, e.venue_name, event_starts_at(e) as at, v.user_id
      from events e join event_rsvps v on v.event_id = e.id
     where e.kind = 'event' and e.status = 'published' and v.status = 'interested' and v.user_id is not null
       and coalesce(v.approval_status, 'approved') = 'approved'
       and e.start_date > now() - interval '2 days' and e.start_date < now() + interval '3 days'
  loop
    if r.at - interval '24 hours' <= now() and r.at > now() + interval '3 hours' then
      insert into event_reminders_sent (event_id, user_id, kind) values (r.id, r.user_id, '1d') on conflict do nothing;
      if found then
        insert into notifications (user_id, type, title, body, link)
        values (r.user_id, 'reminder', left('Tomorrow: ' || r.title, 120), 'Starts ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM') || coalesce(' · ' || split_part(r.venue_name, ',', 1), '') || '. Your pass is ready.', '/pass/' || r.slug || '/ticket');
        n := n + 1;
      end if;
    elsif r.at - interval '1 hour' <= now() and r.at > now() - interval '15 minutes' then
      insert into event_reminders_sent (event_id, user_id, kind) values (r.id, r.user_id, '1h') on conflict do nothing;
      if found then
        insert into notifications (user_id, type, title, body, link)
        values (r.user_id, 'reminder', left('Starting soon: ' || r.title, 120), 'At ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM') || coalesce(' · ' || split_part(r.venue_name, ',', 1), '') || '. Tap for your pass.', '/pass/' || r.slug || '/ticket');
        n := n + 1;
      end if;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.send_event_reminders() from public, anon, authenticated;

-- run it every 5 minutes (pg_cron)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'wanda-event-reminders';
select cron.schedule('wanda-event-reminders', '*/5 * * * *', 'select public.send_event_reminders()');

-- moving an event or appointment (or changing its reminder) arms its reminders again
create or replace function public.rearm_event_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.start_date is distinct from old.start_date or new.start_time is distinct from old.start_time or new.remind_before is distinct from old.remind_before then
    delete from event_reminders_sent where event_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists trg_rearm_event_reminders on public.events;
create trigger trg_rearm_event_reminders after update on public.events for each row execute function public.rearm_event_reminders();

-- ═══════════════════════════════════════════════════════════════
-- 7. Event teams, links and pass designs
--    The organiser can invite co-admins (manage guests, approve, edit the event) and door staff
--    (check guests in) by Wanda username, or by a link sent over email or WhatsApp.
--    Events can list their website and socials, sponsors can have logos (in sponsors jsonb), and the
--    access card can use one of Wanda's designs or the organiser's own artwork with the QR placed on it.
-- ═══════════════════════════════════════════════════════════════
alter table public.events add column if not exists links jsonb;       -- { website, instagram, x, tiktok, facebook, whatsapp }
alter table public.events add column if not exists pass_style jsonb;  -- { mode: 'theme'|'custom', theme, image, qr: { x, y, s } }

create table if not exists public.event_team (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete cascade,
  role         text not null default 'admin' check (role in ('admin', 'door')),
  status       text not null default 'invited' check (status in ('invited', 'active')),
  invite_code  text unique default replace(gen_random_uuid()::text, '-', ''),
  invited_label text,
  invited_by   uuid,
  created_at   timestamptz not null default now()
);
create unique index if not exists event_team_one_each on public.event_team (event_id, user_id) where user_id is not null;
alter table public.event_team enable row level security;

-- the organiser, or an active team member (door staff count only where door is enough)
create or replace function public.is_event_staff(p_event uuid, p_need text default 'admin') returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from events where id = p_event and organizer_id = auth.uid())
      or exists (select 1 from event_team where event_id = p_event and user_id = auth.uid() and status = 'active'
                 and (role = 'admin' or p_need = 'door'))
$$;
grant execute on function public.is_event_staff(uuid, text) to authenticated;

drop policy if exists "team sees the team" on public.event_team;
create policy "team sees the team" on public.event_team for select to authenticated
  using (user_id = auth.uid() or public.is_event_staff(event_id, 'door'));

-- invite: by username (they get a notification) or as a link to send on email/WhatsApp
create or replace function public.event_team_invite(p_event uuid, p_role text, p_username text default null, p_label text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e events; v_user uuid; v_row event_team;
begin
  select * into e from events where id = p_event;
  if e.id is null or e.organizer_id is distinct from auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if p_role not in ('admin', 'door') then return jsonb_build_object('success', false, 'reason', 'bad_role'); end if;
  if (select count(*) from event_team where event_id = p_event) >= 20 then return jsonb_build_object('success', false, 'reason', 'too_many'); end if;
  if nullif(btrim(p_username), '') is not null then
    select id into v_user from profiles where lower(username) = lower(btrim(ltrim(p_username, '@')));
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
  else
    insert into event_team (event_id, role, status, invited_label, invited_by)
    values (p_event, p_role, 'invited', left(nullif(btrim(p_label), ''), 120), auth.uid())
    returning * into v_row;
  end if;
  return jsonb_build_object('success', true, 'id', v_row.id, 'code', v_row.invite_code, 'slug', e.slug);
end $$;
grant execute on function public.event_team_invite(uuid, text, text, text) to authenticated;

-- accept an invite (the code is the secret); a username invite can only be taken by that person
create or replace function public.event_team_accept(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t event_team; e events;
begin
  if auth.uid() is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select * into t from event_team where invite_code = p_code for update;
  if t.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  select * into e from events where id = t.event_id;
  if t.user_id is not null and t.user_id <> auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_yours'); end if;
  if e.organizer_id = auth.uid() then return jsonb_build_object('success', true, 'slug', e.slug, 'role', 'organiser'); end if;
  if t.user_id is null and exists (select 1 from event_team where event_id = t.event_id and user_id = auth.uid()) then
    delete from event_team where id = t.id; -- already on the team
  else
    update event_team set user_id = auth.uid(), status = 'active', invite_code = null where id = t.id;
  end if;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (e.organizer_id, 'event', left(display_name(auth.uid()) || ' joined your team', 120), e.title, '/pass/' || e.slug);
  exception when others then null; end;
  return jsonb_build_object('success', true, 'slug', e.slug, 'role', t.role, 'title', e.title);
end $$;
grant execute on function public.event_team_accept(text) to authenticated;

-- what an invite link is for (shown before accepting)
create or replace function public.event_team_peek(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', e.title, 'slug', e.slug, 'role', t.role, 'image_url', e.image_url, 'by', display_name(e.organizer_id))
    from event_team t join events e on e.id = t.event_id where t.invite_code = p_code
$$;
grant execute on function public.event_team_peek(text) to anon, authenticated;

create or replace function public.event_team_remove(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t event_team;
begin
  select * into t from event_team where id = p_id;
  if t.id is null then return jsonb_build_object('success', false); end if;
  -- the organiser removes anyone; members can leave
  if not exists (select 1 from events where id = t.event_id and organizer_id = auth.uid()) and t.user_id is distinct from auth.uid() then
    return jsonb_build_object('success', false, 'reason', 'not_allowed');
  end if;
  delete from event_team where id = p_id;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_team_remove(uuid) to authenticated;

-- the team can see and manage guests; admins can edit the event
drop policy if exists "read own or organised rsvps" on public.event_rsvps;
create policy "read own or organised rsvps" on public.event_rsvps for select
  using (user_id = auth.uid() or public.is_event_staff(event_id, 'door'));
drop policy if exists "organiser manages rsvps" on public.event_rsvps;
create policy "organiser manages rsvps" on public.event_rsvps for update to authenticated
  using (public.is_event_staff(event_id, 'admin'));
drop policy if exists "team reads its events" on public.events;
create policy "team reads its events" on public.events for select to authenticated
  using (public.is_event_staff(id, 'door'));
drop policy if exists "team admins edit events" on public.events;
create policy "team admins edit events" on public.events for update to authenticated
  using (public.is_event_staff(id, 'admin'));

-- check-in, approvals and payment confirmation: the organiser or their team
create or replace function public.guard_event_rsvp() returns trigger
language plpgsql as $$
declare
  e record;
  is_org boolean;
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  select organizer_id, pay_in_app, is_free, max_capacity into e from events where id = coalesce(new.event_id, old.event_id);
  is_org := public.is_event_staff(coalesce(new.event_id, old.event_id), 'admin');
  if tg_op = 'INSERT' then
    new.payment_status := 'none'; new.pay_reference := null; new.amount := null; new.commission := null;
    new.checked_in_at := null; new.organizer_confirmed := false; new.qty := 1;
    if new.status not in ('interested', 'maybe', 'not_interested') then new.status := 'interested'; end if;
    if e.pay_in_app and not coalesce(e.is_free, true) then
      new.has_paid := false; new.paid_at := null;
      if new.status = 'interested' then raise exception 'Pay for your ticket to say you are going' using errcode = 'P0001'; end if;
    end if;
    if new.status = 'interested' and e.max_capacity is not null and public.event_places_taken(new.event_id) >= e.max_capacity then
      raise exception 'This event is full' using errcode = 'P0001';
    end if;
    return new;
  end if;
  new.event_id := old.event_id; new.user_id := old.user_id;
  new.payment_status := old.payment_status; new.pay_reference := old.pay_reference;
  new.amount := old.amount; new.commission := old.commission; new.qty := old.qty;
  if not is_org then
    new.organizer_confirmed := old.organizer_confirmed; new.checked_in_at := old.checked_in_at;
    if new.status not in ('interested', 'maybe', 'not_interested') then new.status := old.status; end if;
    if e.pay_in_app and not coalesce(e.is_free, true) then
      new.has_paid := old.has_paid; new.paid_at := old.paid_at;
      if new.status = 'interested' and old.payment_status <> 'paid' then new.status := old.status; end if;
    end if;
    if new.status = 'interested' and old.status <> 'interested' and e.max_capacity is not null
       and public.event_places_taken(new.event_id, old.id) + new.qty > e.max_capacity then
      raise exception 'This event is full' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create or replace function public.event_check_in(p_rsvp uuid, p_undo boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  v_before timestamptz;
begin
  select * into r from event_rsvps where id = p_rsvp for update;
  if r.id is null or not public.is_event_staff(r.event_id, 'door') then
    return jsonb_build_object('success', false, 'reason', 'not_allowed');
  end if;
  if not p_undo and r.approval_status <> 'approved' then
    return jsonb_build_object('success', false, 'reason', 'not_approved', 'approval_status', r.approval_status);
  end if;
  v_before := r.checked_in_at;
  update event_rsvps set checked_in_at = case when p_undo then null else coalesce(checked_in_at, now()) end where id = r.id;
  return jsonb_build_object('success', true, 'already', v_before is not null and not p_undo, 'checked_in_at', case when p_undo then null else coalesce(v_before, now()) end);
end $$;
grant execute on function public.event_check_in(uuid, boolean) to authenticated;

create or replace function public.event_review_rsvp(p_rsvp uuid, p_decision text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  e events;
begin
  if p_decision not in ('approved', 'declined', 'pending') then return jsonb_build_object('success', false, 'reason', 'bad_decision'); end if;
  select * into r from event_rsvps where id = p_rsvp for update;
  select * into e from events where id = r.event_id;
  if r.id is null or not public.is_event_staff(e.id, 'admin') then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if p_decision = 'approved' and r.approval_status <> 'approved' and r.status = 'interested' and e.max_capacity is not null
     and event_places_taken(e.id, r.id) + r.qty > e.max_capacity then
    return jsonb_build_object('success', false, 'reason', 'full');
  end if;
  perform set_config('wanda.review', '1', true);
  update event_rsvps set approval_status = p_decision, reviewed_at = case when p_decision = 'pending' then null else now() end where id = r.id;
  perform set_config('wanda.review', '', true);
  if r.user_id is not null and p_decision <> 'pending' and r.approval_status <> p_decision then
    begin
      insert into notifications (user_id, type, title, body, icon, link)
      values (r.user_id, 'rsvp',
        left(case when p_decision = 'approved' then 'You’re in: ' else 'Request not accepted: ' end || e.title, 120),
        case when p_decision = 'approved' then 'The host approved your request. Your pass is ready.' else 'The host couldn’t take your request this time.' end,
        '', case when p_decision = 'approved' then '/pass/' || e.slug || '/ticket' else '/pass/' || e.slug end);
    exception when others then null;
    end;
  end if;
  return jsonb_build_object('success', true, 'approval_status', p_decision);
end $$;
revoke execute on function public.event_review_rsvp(uuid, text) from public, anon;
grant execute on function public.event_review_rsvp(uuid, text) to authenticated;

-- ═══════════════════════════════════════════════════════════════
-- 8. Paying without leaving Wanda, form rules, and bookable appointments
-- ═══════════════════════════════════════════════════════════════

-- ── 8a. Organiser-collected payments, inside the app ──
-- The organiser's bank details are structured (shown with copy buttons), guests send their receipt
-- in the app, the organiser confirms in the app, and both sides are notified at each step.
alter table public.events add column if not exists pay_details jsonb;          -- { bank, account_number, account_name, note }
alter table public.event_rsvps add column if not exists payment_proof_url text; -- documents/receipts/<rsvp id>/...

-- a guest (signed in or not; the pass id is their secret) says they've paid, with an optional receipt
create or replace function public.event_report_payment(p_rsvp uuid, p_proof text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r event_rsvps; e events;
begin
  select * into r from event_rsvps where id = p_rsvp for update;
  if r.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  select * into e from events where id = r.event_id;
  if coalesce(e.is_free, true) or e.pay_in_app then return jsonb_build_object('success', false, 'reason', 'not_manual'); end if;
  if p_proof is not null and p_proof !~ ('^documents/receipts/' || r.id::text || '/') then return jsonb_build_object('success', false, 'reason', 'bad_proof'); end if;
  update event_rsvps set has_paid = true, paid_at = coalesce(paid_at, now()), payment_proof_url = coalesce(p_proof, payment_proof_url) where id = r.id;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (e.organizer_id, 'payment', left(coalesce(nullif(r.guest_name, ''), display_name(r.user_id), 'A guest') || ' says they’ve paid', 120),
            left(e.title || case when p_proof is not null then ' · receipt attached. Tap to check and confirm.' else '. Tap to check and confirm.' end, 200), '/pass/' || e.slug || '?ticket=' || r.id);
  exception when others then null; end;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_report_payment(uuid, text) to anon, authenticated;

-- the organiser (or a co-admin) confirms the money arrived, or says it hasn't
create or replace function public.event_confirm_payment(p_rsvp uuid, p_received boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r event_rsvps; e events;
begin
  select * into r from event_rsvps where id = p_rsvp for update;
  if r.id is null or not public.is_event_staff(r.event_id, 'admin') then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  select * into e from events where id = r.event_id;
  if p_received then
    update event_rsvps set organizer_confirmed = true, has_paid = true, paid_at = coalesce(paid_at, now()) where id = r.id;
  else
    update event_rsvps set organizer_confirmed = false, has_paid = false where id = r.id;
  end if;
  if r.user_id is not null then
    begin
      insert into notifications (user_id, type, title, body, link)
      values (r.user_id, 'payment', left(case when p_received then 'Payment confirmed: ' else 'Payment not received yet: ' end || e.title, 120),
              case when p_received then 'You’re all set. Your pass is ready.' else 'The organiser couldn’t find your payment. Check the details and send your receipt again.' end,
              '/pass/' || e.slug || case when p_received then '/ticket' else '' end);
    exception when others then null; end;
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_confirm_payment(uuid, boolean) to authenticated;

-- receipts: anyone with a pass can upload to its folder; the event's organiser and admins can read them
drop policy if exists "receipts_upload" on storage.objects;
create policy "receipts_upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = 'receipts'
              and exists (select 1 from public.event_rsvps r where r.id::text = (storage.foldername(name))[2]));
drop policy if exists "receipts_read_staff" on storage.objects;
create policy "receipts_read_staff" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = 'receipts'
         and exists (select 1 from public.event_rsvps r where r.id::text = (storage.foldername(name))[2]
                     and (r.user_id = auth.uid() or public.is_event_staff(r.event_id, 'admin'))));

-- ── 8b. Form rules: questions that only show for some answers, and eligibility (e.g. 18+) ──
-- field.show_if = { id: '<earlier question>', in: ['answer', ...] }
-- field.rule    = { op: 'gte'|'lte'|'in'|'age_gte'|'age_lte', value, values: [...], message }
drop function if exists public.event_clean_answers(jsonb, jsonb);
create or replace function public.event_clean_answers(p_fields jsonb, p_answers jsonb, out answers jsonb, out missing text, out ineligible text)
language plpgsql immutable as $$
declare
  f jsonb; v jsonb; txt text; dep jsonb; rule jsonb; ok boolean; num numeric; yrs integer;
begin
  answers := '{}'::jsonb;
  if jsonb_typeof(p_fields) <> 'array' then return; end if;
  for f in select * from jsonb_array_elements(p_fields) loop
    continue when coalesce(f->>'id', '') = '';
    -- hidden unless the earlier answer matches
    if jsonb_typeof(f->'show_if') = 'object' and coalesce(f->'show_if'->>'id', '') <> '' then
      dep := case when jsonb_typeof(p_answers) = 'object' then p_answers->(f->'show_if'->>'id') end;
      continue when dep is null or jsonb_typeof(dep) = 'null' or not exists (
        select 1 from jsonb_array_elements_text(coalesce(f->'show_if'->'in', '[]'::jsonb)) want
         where want = any (case when jsonb_typeof(dep) = 'array' then array(select jsonb_array_elements_text(dep)) else array[dep #>> '{}'] end));
    end if;
    v := case when jsonb_typeof(p_answers) = 'object' then p_answers->(f->>'id') end;
    if jsonb_typeof(v) = 'array' then
      select coalesce(jsonb_agg(left(x, 120)), '[]'::jsonb) into v from (select jsonb_array_elements_text(v) x limit 20) s;
      if jsonb_array_length(v) = 0 then v := null; end if;
    elsif v is not null and jsonb_typeof(v) <> 'null' then
      txt := btrim(v #>> '{}');
      v := case when txt = '' then null else to_jsonb(left(txt, 1000)) end;
    else
      v := null;
    end if;
    if v is null then
      if coalesce((f->>'required')::boolean, false) and missing is null then missing := coalesce(f->>'label', 'A required question'); end if;
      continue;
    end if;
    answers := answers || jsonb_build_object(f->>'id', v);
    -- eligibility
    rule := f->'rule';
    if ineligible is null and jsonb_typeof(rule) = 'object' and coalesce(rule->>'op', '') <> '' then
      ok := true;
      begin
        if rule->>'op' in ('gte', 'lte') then
          num := (v #>> '{}')::numeric;
          ok := case when rule->>'op' = 'gte' then num >= (rule->>'value')::numeric else num <= (rule->>'value')::numeric end;
        elsif rule->>'op' in ('age_gte', 'age_lte') then
          yrs := date_part('year', age(current_date, (v #>> '{}')::date))::integer;
          ok := case when rule->>'op' = 'age_gte' then yrs >= (rule->>'value')::integer else yrs <= (rule->>'value')::integer end;
        elsif rule->>'op' = 'in' then
          ok := exists (select 1 from jsonb_array_elements_text(coalesce(rule->'values', '[]'::jsonb)) a
                         where a = any (case when jsonb_typeof(v) = 'array' then array(select jsonb_array_elements_text(v)) else array[v #>> '{}'] end));
        end if;
      exception when others then ok := false; -- an answer that can't be read can't pass the rule
      end;
      if not ok then ineligible := coalesce(nullif(btrim(rule->>'message'), ''), 'Sorry, this event isn’t open to you.'); end if;
    end if;
  end loop;
end $$;

-- registration respects the rules
create or replace function public.event_rsvp_core(p_event uuid, p_user uuid, p_status text, p_answers jsonb, p_guest jsonb, p_qty integer, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  e events;
  existing event_rsvps;
  v_id uuid;
  v_clean record;
  v_qty integer := greatest(1, least(coalesce(p_qty, 1), 10));
  v_name text := left(btrim(coalesce(p_guest->>'name', '')), 60);
  v_email text := lower(left(btrim(coalesce(p_guest->>'email', '')), 120));
  v_phone text := left(btrim(coalesce(p_guest->>'phone', '')), 30);
  v_paid_event boolean;
begin
  select * into e from events where id = p_event;
  if e.id is null or e.status <> 'published' or e.kind <> 'event' then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if p_status not in ('interested', 'maybe', 'not_interested') then return jsonb_build_object('success', false, 'reason', 'bad_status'); end if;
  if coalesce(e.end_date, e.start_date) < now() - interval '1 day' then return jsonb_build_object('success', false, 'reason', 'ended'); end if;
  v_paid_event := e.pay_in_app and not coalesce(e.is_free, true);
  if p_user is null and length(v_name) < 2 then return jsonb_build_object('success', false, 'reason', 'name_required'); end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('success', false, 'reason', 'bad_email'); end if;
  if p_pay is null and v_paid_event and p_status = 'interested' then return jsonb_build_object('success', false, 'reason', 'payment_required'); end if;
  if p_pay is null then v_qty := 1; end if;

  select * into v_clean from event_clean_answers(e.registration_fields, p_answers);
  if p_status = 'interested' and v_clean.missing is not null then
    return jsonb_build_object('success', false, 'reason', 'missing_answer', 'field', v_clean.missing);
  end if;
  -- the organiser's eligibility rules (age, allowed answers): stop here with their message
  if p_status = 'interested' and v_clean.ineligible is not null then
    return jsonb_build_object('success', false, 'reason', 'ineligible', 'message', v_clean.ineligible);
  end if;

  if p_user is not null then
    select * into existing from event_rsvps where event_id = p_event and user_id = p_user for update;
    if existing.payment_status = 'paid' and p_pay is not null then return jsonb_build_object('success', false, 'reason', 'already_paid', 'id', existing.id); end if;
  end if;

  if (p_status = 'interested' or p_pay is not null) and e.max_capacity is not null
     and event_places_taken(p_event, existing.id) + v_qty > e.max_capacity then
    return jsonb_build_object('success', false, 'reason', 'full', 'left', greatest(0, e.max_capacity - event_places_taken(p_event, existing.id)));
  end if;

  if existing.id is not null then
    update event_rsvps set
      status         = case when p_pay is not null then 'pending'
                            when v_paid_event and p_status = 'interested' and existing.payment_status <> 'paid' then existing.status
                            else p_status end,
      answers        = case when v_clean.answers <> '{}'::jsonb then v_clean.answers else existing.answers end,
      qty            = case when p_pay is not null then v_qty else existing.qty end,
      payment_status = case when p_pay is not null then 'pending' else existing.payment_status end,
      pay_reference  = case when p_pay is not null then p_pay->>'reference' else existing.pay_reference end,
      amount         = case when p_pay is not null then (p_pay->>'amount')::integer else existing.amount end,
      commission     = case when p_pay is not null then (p_pay->>'commission')::integer else existing.commission end,
      updated_at     = now()
    where id = existing.id returning id into v_id;
  else
    insert into event_rsvps (event_id, user_id, guest_name, guest_email, guest_phone, status, answers, qty, payment_status, pay_reference, amount, commission)
    values (p_event, p_user, nullif(v_name, ''), nullif(v_email, ''), nullif(v_phone, ''),
      case when p_pay is not null then 'pending' else p_status end,
      nullif(v_clean.answers, '{}'::jsonb), v_qty,
      case when p_pay is not null then 'pending' else 'none' end,
      p_pay->>'reference', (p_pay->>'amount')::integer, (p_pay->>'commission')::integer)
    returning id into v_id;
  end if;

  -- let the organiser know someone is coming
  if p_pay is null and p_status = 'interested' and (existing.id is null or existing.status <> 'interested') and e.organizer_id is distinct from p_user then
    begin
      insert into notifications (user_id, type, title, body, icon, link)
      values (e.organizer_id, 'rsvp', left('New RSVP · ' || e.title, 120),
        coalesce((select coalesce(nullif(full_name, ''), username) from profiles where id = p_user), nullif(v_name, ''), 'Someone') || case when e.require_approval and not (e.pay_in_app and not coalesce(e.is_free, true)) then ' asked to join. Review it in My Events.' else ' is going.' end,
        '', '/pass/' || e.slug);
    exception when others then null;
    end;
  end if;

  return jsonb_build_object('success', true, 'id', v_id,
    'status', (select status from event_rsvps where id = v_id),
    'payment_status', (select payment_status from event_rsvps where id = v_id));
end $$;
revoke execute on function public.event_rsvp_core(uuid, uuid, text, jsonb, jsonb, integer, jsonb) from public, anon, authenticated;

-- ── 8c. Bookable appointments (like Calendly) ──
-- A booking page: what it is, how long, where, when you're free each week. People pick a free slot.
create table if not exists public.booking_pages (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug         text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  title        text not null check (length(btrim(title)) >= 2),
  description  text,
  duration_min integer not null default 30 check (duration_min between 10 and 480),
  buffer_min   integer not null default 0 check (buffer_min between 0 and 240),
  notice_hours integer not null default 2 check (notice_hours between 0 and 336),
  days_ahead   integer not null default 30 check (days_ahead between 1 and 180),
  location_type text not null default 'in_person' check (location_type in ('in_person', 'online', 'phone')),
  location     text,
  availability jsonb not null default '{"1":[["09:00","17:00"]],"2":[["09:00","17:00"]],"3":[["09:00","17:00"]],"4":[["09:00","17:00"]],"5":[["09:00","17:00"]]}',
  price        integer check (price is null or price >= 0),
  questions    jsonb not null default '[]',
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
alter table public.booking_pages enable row level security;
drop policy if exists "booking pages are public" on public.booking_pages;
create policy "booking pages are public" on public.booking_pages for select using (active or owner_id = auth.uid());
drop policy if exists "owners manage booking pages" on public.booking_pages;
create policy "owners manage booking pages" on public.booking_pages for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  page_id     uuid not null references public.booking_pages(id) on delete cascade,
  owner_id    uuid not null,
  user_id     uuid references auth.users(id) on delete set null,
  name        text not null,
  email       text,
  phone       text,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  answers     jsonb,
  note        text,
  status      text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  cancelled_by text,
  reminded_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists bookings_page_time on public.bookings (page_id, starts_at) where status = 'confirmed';
alter table public.bookings enable row level security;
drop policy if exists "see your bookings" on public.bookings;
create policy "see your bookings" on public.bookings for select to authenticated using (owner_id = auth.uid() or user_id = auth.uid());

-- busy times on a day (no names): for showing free slots
create or replace function public.booking_busy(p_page uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('s', b.starts_at - make_interval(mins => p.buffer_min), 'e', b.ends_at + make_interval(mins => p.buffer_min))), '[]'::jsonb)
    from bookings b join booking_pages p on p.id = b.page_id
   where b.page_id = p_page and b.status = 'confirmed' and b.starts_at < p_to and b.ends_at > p_from
$$;
grant execute on function public.booking_busy(uuid, timestamptz, timestamptz) to anon, authenticated;

-- book a slot (signed in or as a guest); checks the hours, notice, clashes and the host's questions
create or replace function public.book_slot(p_page uuid, p_start timestamptz, p_guest jsonb default null, p_answers jsonb default '{}'::jsonb, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p booking_pages; v_end timestamptz; v_local timestamp; v_dow text; ok boolean := false; rng jsonb;
  v_name text; v_email text; v_phone text; v_clean record; v_id uuid; v_when text;
begin
  select * into p from booking_pages where id = p_page and active;
  if p.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if p.owner_id = auth.uid() then return jsonb_build_object('success', false, 'reason', 'own_page'); end if;
  v_end := p_start + make_interval(mins => p.duration_min);
  if p_start < now() + make_interval(hours => p.notice_hours) then return jsonb_build_object('success', false, 'reason', 'too_soon'); end if;
  if p_start > now() + make_interval(days => p.days_ahead) then return jsonb_build_object('success', false, 'reason', 'too_far'); end if;
  -- inside the host's hours that day (Lagos time)
  v_local := p_start at time zone 'Africa/Lagos';
  v_dow := extract(dow from v_local)::text;
  for rng in select * from jsonb_array_elements(coalesce(p.availability->v_dow, '[]'::jsonb)) loop
    if v_local::time >= (rng->>0)::time and (v_local + make_interval(mins => p.duration_min))::time <= (rng->>1)::time
       and (v_local + make_interval(mins => p.duration_min))::date = v_local::date then ok := true; end if;
  end loop;
  if not ok then return jsonb_build_object('success', false, 'reason', 'outside_hours'); end if;

  if auth.uid() is null then
    v_name := left(btrim(coalesce(p_guest->>'name', '')), 60);
    v_email := lower(left(btrim(coalesce(p_guest->>'email', '')), 120));
    v_phone := left(btrim(coalesce(p_guest->>'phone', '')), 30);
    if length(v_name) < 2 then return jsonb_build_object('success', false, 'reason', 'name_required'); end if;
    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('success', false, 'reason', 'bad_email'); end if;
  else
    v_name := coalesce(nullif(left(btrim(coalesce(p_guest->>'name', '')), 60), ''), display_name(auth.uid()));
    v_email := nullif(lower(left(btrim(coalesce(p_guest->>'email', '')), 120)), '');
    v_phone := nullif(left(btrim(coalesce(p_guest->>'phone', '')), 30), '');
  end if;
  select * into v_clean from event_clean_answers(p.questions, p_answers);
  if v_clean.missing is not null then return jsonb_build_object('success', false, 'reason', 'missing_answer', 'field', v_clean.missing); end if;
  if v_clean.ineligible is not null then return jsonb_build_object('success', false, 'reason', 'ineligible', 'message', v_clean.ineligible); end if;

  perform pg_advisory_xact_lock(hashtext(p.id::text));
  if exists (select 1 from bookings b where b.page_id = p.id and b.status = 'confirmed'
              and b.starts_at - make_interval(mins => p.buffer_min) < v_end and b.ends_at + make_interval(mins => p.buffer_min) > p_start) then
    return jsonb_build_object('success', false, 'reason', 'taken');
  end if;
  insert into bookings (page_id, owner_id, user_id, name, email, phone, starts_at, ends_at, answers, note)
  values (p.id, p.owner_id, auth.uid(), v_name, nullif(v_email, ''), nullif(v_phone, ''), p_start, v_end, nullif(v_clean.answers, '{}'::jsonb), nullif(left(btrim(coalesce(p_note, '')), 500), ''))
  returning id into v_id;
  v_when := to_char(v_local, 'FMDy FMDD Mon, FMHH12:MI AM');
  begin
    insert into notifications (user_id, type, title, body, link)
    values (p.owner_id, 'event', left('New booking: ' || p.title, 120), v_name || ' · ' || v_when, '/dashboard?tab=events');
    if auth.uid() is not null then
      insert into notifications (user_id, type, title, body, link)
      values (auth.uid(), 'event', left('Booked: ' || p.title, 120), v_when || coalesce(' · ' || p.location, ''), '/book/' || p.slug || '?b=' || v_id);
    end if;
  exception when others then null; end;
  return jsonb_build_object('success', true, 'id', v_id, 'starts_at', p_start, 'ends_at', v_end);
end $$;
grant execute on function public.book_slot(uuid, timestamptz, jsonb, jsonb, text) to anon, authenticated;

-- a booking by its id (the booker's link) or for the host
create or replace function public.booking_get(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', b.id, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'status', b.status, 'name', b.name,
           'title', p.title, 'slug', p.slug, 'location', p.location, 'location_type', p.location_type, 'host', display_name(p.owner_id), 'owner_id', p.owner_id)
    from bookings b join booking_pages p on p.id = b.page_id where b.id = p_id
$$;
grant execute on function public.booking_get(uuid) to anon, authenticated;

-- cancel: the host, the signed-in booker, or a guest with the booking link
create or replace function public.booking_cancel(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b bookings; p booking_pages; by_host boolean;
begin
  select * into b from bookings where id = p_id for update;
  if b.id is null or b.status = 'cancelled' then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  select * into p from booking_pages where id = b.page_id;
  by_host := b.owner_id = auth.uid();
  if not by_host and b.user_id is not null and b.user_id is distinct from auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if b.starts_at < now() then return jsonb_build_object('success', false, 'reason', 'past'); end if;
  update bookings set status = 'cancelled', cancelled_by = case when by_host then 'host' else 'guest' end where id = b.id;
  begin
    if by_host and b.user_id is not null then
      insert into notifications (user_id, type, title, body, link) values (b.user_id, 'event', left('Cancelled: ' || p.title, 120), 'The host cancelled your booking for ' || to_char(b.starts_at at time zone 'Africa/Lagos', 'FMDy FMDD Mon, FMHH12:MI AM') || '.', '/book/' || p.slug);
    elsif not by_host then
      insert into notifications (user_id, type, title, body, link) values (b.owner_id, 'event', left('Booking cancelled: ' || p.title, 120), b.name || ' cancelled ' || to_char(b.starts_at at time zone 'Africa/Lagos', 'FMDy FMDD Mon, FMHH12:MI AM') || '.', '/dashboard?tab=events');
    end if;
  exception when others then null; end;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.booking_cancel(uuid) to anon, authenticated;

-- reminders an hour before, for the host and a signed-in booker (pushed to phones)
create or replace function public.send_booking_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; v_when text;
begin
  for r in update bookings b set reminded_at = now()
             from booking_pages p
            where p.id = b.page_id and b.status = 'confirmed' and b.reminded_at is null
              and b.starts_at - interval '1 hour' <= now() and b.starts_at > now() - interval '10 minutes'
           returning b.*, p.title, p.location, p.slug loop
    v_when := to_char(r.starts_at at time zone 'Africa/Lagos', 'FMHH12:MI AM');
    insert into notifications (user_id, type, title, body, link)
    values (r.owner_id, 'reminder', left('Soon: ' || r.title || ' with ' || r.name, 120), 'At ' || v_when, '/dashboard?tab=events');
    if r.user_id is not null then
      insert into notifications (user_id, type, title, body, link)
      values (r.user_id, 'reminder', left('Soon: ' || r.title, 120), 'At ' || v_when || coalesce(' · ' || r.location, ''), '/book/' || r.slug || '?b=' || r.id);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_booking_reminders() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'wanda-booking-reminders';
select cron.schedule('wanda-booking-reminders', '*/5 * * * *', 'select public.send_booking_reminders()');
-- the booking confirmation email goes once (see /api/send-email type 'booking')
alter table public.bookings add column if not exists emailed_at timestamptz;
