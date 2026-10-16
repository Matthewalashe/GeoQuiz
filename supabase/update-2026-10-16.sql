-- ═══════════════════════════════════════════════════════════════
-- Update for 16 October 2026. Run after update-2026-10-14.sql. Safe to re-run.
--   1. Updates can carry several photos
--   2. Comments on updates can be liked and replied to (like X)
--   3. Hosts can screen guests (approve or decline RSVPs)
-- ═══════════════════════════════════════════════════════════════

-- 1. Several photos per update. image_url stays the first photo, so older app versions still show it.
alter table public.seller_posts add column if not exists images jsonb;

-- 2. Replies and likes on comments
alter table public.post_comments add column if not exists parent_id uuid references public.post_comments(id) on delete cascade;
alter table public.post_comments add column if not exists like_count integer not null default 0;
alter table public.post_comments add column if not exists reply_count integer not null default 0;
create index if not exists post_comments_parent on public.post_comments (parent_id);

create table if not exists public.comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.comment_likes enable row level security;
drop policy if exists "anyone reads comment likes" on public.comment_likes;
create policy "anyone reads comment likes" on public.comment_likes for select using (true);
drop policy if exists "like as yourself" on public.comment_likes;
create policy "like as yourself" on public.comment_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "unlike your own" on public.comment_likes;
create policy "unlike your own" on public.comment_likes for delete to authenticated using (user_id = auth.uid());

-- counts stay right, and the comment's author hears about likes
create or replace function public.comment_like_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare c post_comments;
begin
  if tg_op = 'INSERT' then
    update post_comments set like_count = like_count + 1 where id = new.comment_id returning * into c;
    if c.user_id is not null and c.user_id <> new.user_id then
      begin
        insert into notifications (user_id, type, title, body, icon, link)
        values (c.user_id, 'like', 'Someone liked your comment', left(c.body, 120), '', '/updates/' || c.post_id);
      exception when others then null;
      end;
    end if;
    return new;
  end if;
  update post_comments set like_count = greatest(0, like_count - 1) where id = old.comment_id;
  return old;
end $$;
drop trigger if exists trg_comment_like_count on public.comment_likes;
create trigger trg_comment_like_count after insert or delete on public.comment_likes
  for each row execute function public.comment_like_count();

create or replace function public.comment_reply_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent post_comments;
begin
  if tg_op = 'INSERT' then
    if new.parent_id is not null then
      update post_comments set reply_count = reply_count + 1 where id = new.parent_id returning * into parent;
      if parent.user_id is not null and parent.user_id <> new.user_id then
        begin
          insert into notifications (user_id, type, title, body, icon, link)
          values (parent.user_id, 'comment', 'New reply to your comment', left(new.body, 120), '', '/updates/' || new.post_id);
        exception when others then null;
        end;
      end if;
    end if;
    return new;
  end if;
  if old.parent_id is not null then update post_comments set reply_count = greatest(0, reply_count - 1) where id = old.parent_id; end if;
  return old;
end $$;
drop trigger if exists trg_comment_reply_count on public.post_comments;
create trigger trg_comment_reply_count after insert or delete on public.post_comments
  for each row execute function public.comment_reply_count();

-- ═══════════════════════════════════════════════════════════════
-- 3. Guest screening for events (like Eventbrite / Luma "approval required")
--    Hosts can review RSVPs: requests wait as pending until the host approves or declines.
--    Applies to free events and events paid outside the app (in-app tickets are paid up front).
-- ═══════════════════════════════════════════════════════════════
alter table public.events add column if not exists require_approval boolean not null default false;
alter table public.event_rsvps add column if not exists approval_status text not null default 'approved';
alter table public.event_rsvps add column if not exists reviewed_at timestamptz;
alter table public.event_rsvps drop constraint if exists event_rsvps_approval_status_check;
alter table public.event_rsvps add constraint event_rsvps_approval_status_check check (approval_status in ('pending', 'approved', 'declined'));

-- Only the host's review (event_review_rsvp) changes approval; new requests to screened events wait.
create or replace function public.screen_event_rsvp() returns trigger
language plpgsql as $$
declare e record;
begin
  if coalesce(current_setting('wanda.review', true), '') = '1' then return new; end if;
  select organizer_id, require_approval, pay_in_app, is_free into e from events where id = new.event_id;
  if tg_op = 'UPDATE' then
    new.approval_status := old.approval_status; new.reviewed_at := old.reviewed_at;
    return new;
  end if;
  new.reviewed_at := null;
  new.approval_status := case
    when coalesce(e.require_approval, false) and not (e.pay_in_app and not coalesce(e.is_free, true))
     and new.user_id is distinct from e.organizer_id then 'pending'
    else 'approved' end;
  return new;
end $$;
drop trigger if exists trg_screen_event_rsvp on public.event_rsvps;
create trigger trg_screen_event_rsvp before insert or update on public.event_rsvps
  for each row execute function public.screen_event_rsvp();

-- places: only approved guests hold a place (pending requests don't fill the event)
create or replace function public.event_places_taken(p_event uuid, p_except uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty), 0)::integer from event_rsvps
   where event_id = p_event and (p_except is null or id <> p_except) and approval_status = 'approved'
     and (status = 'interested' or (status = 'pending' and payment_status = 'pending' and created_at > now() - interval '30 minutes'))
$$;

-- the host approves, declines or resets a request; the guest is told in the app
create or replace function public.event_review_rsvp(p_rsvp uuid, p_decision text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  e events;
begin
  if p_decision not in ('approved', 'declined', 'pending') then return jsonb_build_object('success', false, 'reason', 'bad_decision'); end if;
  select * into r from event_rsvps where id = p_rsvp for update;
  select * into e from events where id = r.event_id;
  if r.id is null or e.organizer_id is distinct from auth.uid() then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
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

-- door check-in only lets approved guests through
create or replace function public.event_check_in(p_rsvp uuid, p_undo boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  v_before timestamptz;
begin
  select * into r from event_rsvps where id = p_rsvp for update;
  if r.id is null or not exists (select 1 from events where id = r.event_id and organizer_id = auth.uid()) then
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

-- passes and public counts show approval
create or replace function public.event_ticket(p_rsvp uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', r.id, 'event_id', r.event_id, 'status', r.status, 'qty', r.qty, 'payment_status', r.payment_status,
    'has_paid', r.has_paid, 'organizer_confirmed', r.organizer_confirmed, 'checked_in_at', r.checked_in_at, 'approval_status', r.approval_status, 'amount', r.amount,
    'name', coalesce(nullif(r.guest_name, ''), nullif(p.full_name, ''), p.username, 'Guest'), 'user_id', r.user_id, 'slug', e.slug)
  from event_rsvps r join events e on e.id = r.event_id left join profiles p on p.id = r.user_id
  where r.id = p_rsvp
$$;
grant execute on function public.event_ticket(uuid) to anon, authenticated;

create or replace function public.event_public_stats(p_event uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'going', coalesce(sum(r.qty) filter (where r.status = 'interested' and r.approval_status = 'approved'), 0),
    'maybe', count(*) filter (where r.status = 'maybe'),
    'left', case when e.max_capacity is null then null else greatest(0, e.max_capacity - event_places_taken(e.id)) end,
    'faces', coalesce((select jsonb_agg(jsonb_build_object('name', split_part(coalesce(nullif(p.full_name, ''), p.username, 'Guest'), ' ', 1), 'avatar_url', nullif(p.avatar_url, '')))
       from (select user_id from event_rsvps where event_id = e.id and status = 'interested' and approval_status = 'approved' and user_id is not null order by created_at desc limit 6) x
       join profiles p on p.id = x.user_id), '[]'::jsonb))
  from events e left join event_rsvps r on r.event_id = e.id
  where e.id = p_event and e.status = 'published' and e.kind = 'event'
  group by e.id
$$;
grant execute on function public.event_public_stats(uuid) to anon, authenticated;

-- the host hears "asked to join" for screened events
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
