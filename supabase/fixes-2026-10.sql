-- ═══════════════════════════════════════════════════════════════
-- Fixes for reactions on updates (October 2026). Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- 1. Like and comment counters: the trigger functions ran as the person reacting, so row
--    security on seller_posts silently blocked the count update on other people's posts.
create or replace function public.update_like_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update seller_posts set like_count = coalesce(like_count, 0) + 1 where id = new.post_id;
    return new;
  elsif tg_op = 'DELETE' then
    update seller_posts set like_count = greatest(coalesce(like_count, 0) - 1, 0) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

create or replace function public.update_comment_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update seller_posts set comment_count = coalesce(comment_count, 0) + 1 where id = new.post_id;
    return new;
  elsif tg_op = 'DELETE' then
    update seller_posts set comment_count = greatest(coalesce(comment_count, 0) - 1, 0) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

-- 2. One like per person per post (double taps used to create duplicates)
delete from public.post_likes a using public.post_likes b
 where a.post_id = b.post_id and a.user_id = b.user_id and a.ctid > b.ctid;
create unique index if not exists post_likes_one_per_user on public.post_likes (post_id, user_id);

-- 3. Recount from the real rows
update public.seller_posts p set
  like_count = (select count(*) from public.post_likes l where l.post_id = p.id),
  comment_count = (select count(*) from public.post_comments c where c.post_id = p.id);

-- 4. People can remove comments on their own updates (spam, rudeness)
drop policy if exists "Post owners can delete comments" on public.post_comments;
create policy "Post owners can delete comments" on public.post_comments for delete
  using (exists (select 1 from public.seller_posts p where p.id = post_id and p.user_id = auth.uid()));

-- ═══════════════════════════════════════════════════════════════
-- Notifications created by the database, so they arrive even if the other person's app is
-- closed when it happens (they appear in the bell and as a browser alert on next open).
-- ═══════════════════════════════════════════════════════════════
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand'
)) not valid;

create or replace function public.display_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(full_name, ''), nullif(username, ''), 'Someone') from profiles where id = p_user
$$;

-- someone liked your update
create or replace function public.notify_post_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select user_id into v_owner from seller_posts where id = new.post_id;
  -- one notice per person per update, however often they like and unlike
  if v_owner is not null and v_owner <> new.user_id and not exists (
    select 1 from notifications where user_id = v_owner and type = 'like' and link = '/updates/' || new.post_id
      and title = display_name(new.user_id) || ' liked your update'
  ) then
    insert into notifications (user_id, type, title, body, link)
    values (v_owner, 'like', display_name(new.user_id) || ' liked your update', '', '/updates/' || new.post_id);
  end if;
  return new;
end; $$;
drop trigger if exists trg_notify_post_like on public.post_likes;
create trigger trg_notify_post_like after insert on public.post_likes for each row execute function public.notify_post_like();

-- someone commented on your update
create or replace function public.notify_post_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select user_id into v_owner from seller_posts where id = new.post_id;
  if v_owner is not null and v_owner <> new.user_id then
    insert into notifications (user_id, type, title, body, link)
    values (v_owner, 'comment', display_name(new.user_id) || ' commented on your update', left(new.body, 140), '/updates/' || new.post_id);
  end if;
  return new;
end; $$;
drop trigger if exists trg_notify_post_comment on public.post_comments;
create trigger trg_notify_post_comment after insert on public.post_comments for each row execute function public.notify_post_comment();

-- a new message (one notification per conversation until the person reads it)
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.is_official then return new; end if;
  for r in select user_id from conversation_participants where conversation_id = new.conversation_id and user_id <> new.sender_id loop
    if not exists (
      select 1 from notifications where user_id = r.user_id and type = 'message' and read = false
        and link = '/messages/' || new.conversation_id
    ) then
      insert into notifications (user_id, type, title, body, link)
      values (r.user_id, 'message', 'New message from ' || display_name(new.sender_id), left(new.content, 140), '/messages/' || new.conversation_id);
    end if;
  end loop;
  return new;
end; $$;
drop trigger if exists trg_notify_message on public.messages;
create trigger trg_notify_message after insert on public.messages for each row execute function public.notify_message();

-- someone is going to your event
create or replace function public.notify_rsvp() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record;
begin
  select organizer_id, title, slug into e from events where id = new.event_id;
  if e.organizer_id is not null and e.organizer_id is distinct from new.user_id then
    insert into notifications (user_id, type, title, body, link)
    values (e.organizer_id, 'rsvp', coalesce(display_name(new.user_id), new.guest_name, 'Someone') || ' is interested in ' || e.title, '', '/pass/' || e.slug);
  end if;
  return new;
end; $$;
drop trigger if exists trg_notify_rsvp on public.event_rsvps;
create trigger trg_notify_rsvp after insert on public.event_rsvps for each row execute function public.notify_rsvp();
