-- Lagos Indigenes Singles Connect is postponed: Saturday 12 December 2026 → Saturday 27 March 2027, 10am Lagos time.
-- Passes read the event's date, so tickets carry over. Run once.
update public.events
   set start_date = '2027-03-27T09:00:00+00:00', -- 10:00 in Lagos
       start_time = '10:00',
       updated_at = now()
 where id = '3ede43f9-c7dd-4481-9136-ae1f956ae477';

select title, start_date, start_time from public.events where id = '3ede43f9-c7dd-4481-9136-ae1f956ae477';
