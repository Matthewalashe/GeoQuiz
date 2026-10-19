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
