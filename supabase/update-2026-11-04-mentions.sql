-- @mentions: tagging @username in an update or a comment notifies that person (in the app; push
-- follows whatever the notifications table already sends). Up to 10 people per post, never yourself.
-- Run once in the Supabase SQL editor, after update-2026-11-04-birthdays.sql. Safe to run again.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand', 'event', 'claim', 'reminder', 'birthday', 'mention'
)) not valid;

-- the people tagged in a piece of text (an email address like ada@site.com is not a tag)
create or replace function public.mentioned_users(p_text text, p_author uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct p.id
  from regexp_matches(coalesce(p_text, ''), '(?:^|[^A-Za-z0-9_.])@([A-Za-z0-9_.]{3,20})', 'g') as m(h)
  join profiles p on lower(p.username) = lower(rtrim(m.h[1], '.'))
  where p.id is distinct from p_author
  limit 10
$$;

create or replace function public.notify_mentions()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  author text;
  post uuid;
  txt text;
  shop uuid;
begin
  if tg_table_name = 'seller_posts' then
    post := new.id; txt := new.body; shop := new.listing_id;
  else
    post := new.post_id; txt := new.body; shop := null;
  end if;
  if txt is null or position('@' in txt) = 0 then return new; end if;
  if shop is not null then select name into author from business_listings where id = shop; end if;
  if author is null then
    select coalesce(nullif(trim(full_name), ''), nullif(username, ''), 'Someone') into author from profiles where id = new.user_id;
  end if;
  insert into notifications (user_id, type, title, body, link)
  select u, 'mention',
         coalesce(author, 'Someone') || case when tg_table_name = 'seller_posts' then ' mentioned you in an update' else ' mentioned you in a comment' end,
         left(regexp_replace(txt, '\s+', ' ', 'g'), 140),
         '/updates/' || post
  from mentioned_users(txt, new.user_id) as u;
  return new;
exception when others then
  return new; -- a tag should never stop a post going out
end $$;

drop trigger if exists trg_post_mentions on public.seller_posts;
create trigger trg_post_mentions after insert on public.seller_posts for each row execute function public.notify_mentions();
drop trigger if exists trg_comment_mentions on public.post_comments;
create trigger trg_comment_mentions after insert on public.post_comments for each row execute function public.notify_mentions();

revoke execute on function public.mentioned_users(text, uuid) from public, anon, authenticated;
