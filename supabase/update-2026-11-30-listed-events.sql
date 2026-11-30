-- 30 November 2026. Safe to re-run. Events Wanda lists from the organisers' announcements (concerts, festivals,
-- the Lagos State calendar, films in cinemas) are marked as listed: the organiser sells the tickets, so Wanda takes
-- no payment for them. People tap "I'm going" to save and get reminders, and "Official tickets" opens the
-- organiser's own page. Wanda's own ticketed events (paid through Wanda) are not touched.

update public.events
   set curated = true
 where coalesce(curated, false) = false
   and coalesce(pay_in_app, false) = false
   and organizer_name = 'Wanda'
   and organizer_id in (select id from public.profiles where role = 'admin');

notify pgrst, 'reload schema';
