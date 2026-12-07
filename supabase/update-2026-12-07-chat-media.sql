-- 7 December 2026 (seventh update). Safe to re-run. Messages carry photos, videos, voice notes, documents and
-- forms, like WhatsApp. Files go in a private "chat" store, in a folder named after the conversation; only the
-- two people in that conversation can upload there or open them (the app shows them through short-lived links).

-- 1. The private store: up to 50MB a file, only pictures, video, audio and everyday documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 52428800, array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
  'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp',
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/x-m4a', 'audio/wav', 'audio/3gpp',
  'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv', 'application/rtf', 'application/zip'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat files: people in the chat read" on storage.objects;
create policy "chat files: people in the chat read" on storage.objects for select to authenticated
  using (bucket_id = 'chat' and exists (
    select 1 from public.conversation_participants p
     where p.conversation_id::text = (storage.foldername(name))[1] and p.user_id = auth.uid()));

drop policy if exists "chat files: people in the chat upload" on storage.objects;
create policy "chat files: people in the chat upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and exists (
    select 1 from public.conversation_participants p
     where p.conversation_id::text = (storage.foldername(name))[1] and p.user_id = auth.uid()));

-- 2. What a message's media can be. GIFs and stickers as before; files point into this conversation's own
--    folder; a form carries its questions; a filled-in form carries the answers.
alter table public.messages drop constraint if exists messages_media_check;
alter table public.messages add constraint messages_media_check check (
  media is null or (
    pg_column_size(media) < 40000 and (
      (media->>'type' in ('gif', 'sticker') and (media->>'url') ~ '^(https://|/stickers/)')
      or (media->>'type' in ('image', 'video', 'audio', 'file')
          and (media->>'path') = conversation_id::text || '/' || substring(media->>'path' from '[^/]+$')
          and (media->>'path') ~ '/[A-Za-z0-9._-]{1,120}$')
      or (media->>'type' = 'form' and jsonb_typeof(media->'fields') = 'array')
      or (media->>'type' = 'form_reply' and jsonb_typeof(media->'answers') = 'array')
    )
  )
);

notify pgrst, 'reload schema';
