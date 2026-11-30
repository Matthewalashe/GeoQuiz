-- 30 November 2026. Safe to re-run. Likes and comments on your updates now come by email too.
-- The notification itself is unchanged; this only lets the database ask /api/send-email to email it.
-- The server reads the text and address itself, emails each notification once, skips people who chose
-- "Stop these emails" (email_optouts), and sends at most one email per update every 30 minutes.

alter table public.notifications add column if not exists emailed_at timestamptz;

drop trigger if exists trg_email_notification on public.notifications;
create trigger trg_email_notification after insert on public.notifications
  for each row when (new.type in ('billing', 'brand', 'plan', 'like', 'comment')) execute function public.email_notification();

notify pgrst, 'reload schema';
