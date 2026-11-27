-- 27 November 2026. Safe to re-run. Videos in Updates, for Wanda's admin account only (for now).
--   1. The media bucket accepts videos (MP4, MOV, WebM) up to 50MB.
--   2. The database refuses a video in an update from anyone whose profile role isn't 'admin',
--      so the rule holds even if someone edits the app.

-- 1. Let the media bucket take videos. A null type list already allows everything, so only add to a real list.
update storage.buckets
set allowed_mime_types = (
  select array(select distinct unnest(allowed_mime_types || array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v']))
)
where id = 'media' and allowed_mime_types is not null;

update storage.buckets set file_size_limit = 52428800
where id = 'media' and file_size_limit is not null and file_size_limit < 52428800;

-- 2. Videos only from admins
create or replace function public.seller_posts_video_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  has_video boolean;
begin
  select exists (
    select 1 from jsonb_array_elements_text(coalesce(new.images, '[]'::jsonb)) u
    where u ~* '\.(mp4|m4v|mov|webm)(\?|#|$)'
  ) or coalesce(new.image_url, '') ~* '\.(mp4|m4v|mov|webm)(\?|#|$)'
  into has_video;
  if has_video and not exists (select 1 from public.profiles where id = new.user_id and role = 'admin') then
    raise exception 'Only photos can be added to an update.';
  end if;
  return new;
end $$;

drop trigger if exists seller_posts_video_guard on public.seller_posts;
create trigger seller_posts_video_guard before insert or update of images, image_url on public.seller_posts
  for each row execute function public.seller_posts_video_guard();

notify pgrst, 'reload schema';
