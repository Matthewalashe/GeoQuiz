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
