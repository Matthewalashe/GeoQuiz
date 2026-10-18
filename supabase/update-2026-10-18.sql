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
