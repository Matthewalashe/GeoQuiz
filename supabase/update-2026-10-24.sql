-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-24: file uploads in event and booking forms
--   Respondents (guests too) can attach a photo or PDF (ID, certificate, licence…) to a
--   "File upload" question. Files go to the private "documents" bucket under
--   forms/<event id or booking page id>/<random>/<name>, and only that event's organiser and
--   co-admins, the booking page's host, the person who sent it, and Wanda admins can open them.
-- Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

drop policy if exists "forms_upload" on storage.objects;
create policy "forms_upload" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'documents' and (storage.foldername(name))[1] = 'forms'
    and (exists (select 1 from public.events e where e.id::text = (storage.foldername(name))[2] and e.status = 'published')
      or exists (select 1 from public.booking_pages p where p.id::text = (storage.foldername(name))[2] and p.active))
  );

drop policy if exists "forms_read" on storage.objects;
create policy "forms_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'documents' and (storage.foldername(name))[1] = 'forms'
    and (owner = auth.uid() or public.is_admin()
      or exists (select 1 from public.events e where e.id::text = (storage.foldername(name))[2] and public.is_event_staff(e.id, 'admin'))
      or exists (select 1 from public.booking_pages p where p.id::text = (storage.foldername(name))[2] and p.owner_id = auth.uid()))
  );
