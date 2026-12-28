-- CMS → Photos and reviews: a shared queue for the photos and reviews people add to events.
-- Admins and moderators see the newest first, mark them "Looks fine" (they leave the queue for everyone)
-- or remove them (the person gets a short notice). Needs update-2026-12-28-event-moments.sql. Safe to run twice.

alter table public.event_photos add column if not exists checked_at timestamptz;
alter table public.event_photos add column if not exists checked_by uuid references auth.users (id) on delete set null;
alter table public.event_reviews add column if not exists checked_at timestamptz;
alter table public.event_reviews add column if not exists checked_by uuid references auth.users (id) on delete set null;
-- a changed review goes back into the queue
create or replace function public.event_review_rechecked() returns trigger language plpgsql as $$
begin
  if new.rating is distinct from old.rating or new.body is distinct from old.body then new.checked_at := null; new.checked_by := null; end if;
  return new;
end $$;
drop trigger if exists trg_event_review_rechecked on public.event_reviews;
create trigger trg_event_review_rechecked before update on public.event_reviews for each row execute function public.event_review_rechecked();

-- the queue: p_kind 'photos' or 'reviews', p_checked false (to check) or true (already checked)
create or replace function public.event_moments_queue(p_kind text, p_checked boolean default false, p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only Wanda staff can see this' using errcode = '42501'; end if;
  if p_kind = 'photos' then
    return jsonb_build_object(
      'waiting', (select count(*) from event_photos where checked_at is null),
      'reviews_waiting', (select count(*) from event_reviews where checked_at is null),
      'items', coalesce((select jsonb_agg(x order by x.at desc) from (
        select ph.id, ph.url, ph.caption, ph.created_at as at, ph.checked_at, ph.user_id,
               coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username,
               e.id as event_id, e.title as event_title, coalesce(nullif(e.slug, ''), e.id::text) as event_path,
               public.event_went(e.id, ph.user_id) as went
          from event_photos ph
          join events e on e.id = ph.event_id
          left join profiles p on p.id = ph.user_id
         where (ph.checked_at is not null) = coalesce(p_checked, false)
         order by ph.created_at desc
         limit greatest(1, least(coalesce(p_limit, 100), 300))) x), '[]'::jsonb));
  end if;
  return jsonb_build_object(
    'waiting', (select count(*) from event_reviews where checked_at is null),
    'photos_waiting', (select count(*) from event_photos where checked_at is null),
    'items', coalesce((select jsonb_agg(x order by x.at desc) from (
      select r.event_id || ':' || r.user_id as id, r.rating, r.body, greatest(r.created_at, r.updated_at) as at, r.checked_at, r.user_id,
             coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username,
             e.id as event_id, e.title as event_title, coalesce(nullif(e.slug, ''), e.id::text) as event_path,
             public.event_went(e.id, r.user_id) as went
        from event_reviews r
        join events e on e.id = r.event_id
        left join profiles p on p.id = r.user_id
       where (r.checked_at is not null) = coalesce(p_checked, false)
       order by greatest(r.created_at, r.updated_at) desc
       limit greatest(1, least(coalesce(p_limit, 100), 300))) x), '[]'::jsonb));
end $$;
grant execute on function public.event_moments_queue(text, boolean, integer) to authenticated;

-- "Looks fine" (p_ok) or remove. p_id: a photo id, or "<event id>:<user id>" for a review.
create or replace function public.event_moment_moderate(p_kind text, p_id text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_event uuid; v_user uuid; v_title text; v_path text;
begin
  if not public.is_admin() then raise exception 'Only Wanda staff can do this' using errcode = '42501'; end if;
  if p_kind = 'photos' then
    select ph.event_id, ph.user_id into v_event, v_user from event_photos ph where ph.id = p_id::uuid;
    if v_event is null then return jsonb_build_object('success', false, 'reason', 'gone'); end if;
    if p_ok then
      update event_photos set checked_at = now(), checked_by = auth.uid() where id = p_id::uuid;
    else
      delete from event_photos where id = p_id::uuid;
    end if;
  else
    v_event := split_part(p_id, ':', 1)::uuid; v_user := split_part(p_id, ':', 2)::uuid;
    if not exists (select 1 from event_reviews where event_id = v_event and user_id = v_user) then
      return jsonb_build_object('success', false, 'reason', 'gone');
    end if;
    if p_ok then
      update event_reviews set checked_at = now(), checked_by = auth.uid() where event_id = v_event and user_id = v_user;
    else
      delete from event_reviews where event_id = v_event and user_id = v_user;
    end if;
  end if;
  if not p_ok then
    select e.title, coalesce(nullif(e.slug, ''), e.id::text) into v_title, v_path from events e where e.id = v_event;
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'info',
            left(case when p_kind = 'photos' then 'Your photo on ' else 'Your review of ' end || coalesce(v_title, 'an event') || ' was removed', 120),
            'It didn’t follow Wanda’s community guidelines.', '/pass/' || v_path || '#moments');
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_moment_moderate(text, text, boolean) to authenticated;

notify pgrst, 'reload schema';

select (select count(*) from public.event_photos where checked_at is null) as photos_to_check,
       (select count(*) from public.event_reviews where checked_at is null) as reviews_to_check;
