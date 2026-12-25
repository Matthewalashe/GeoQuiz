-- 25 December 2026. Safe to re-run. Love in the Boulevard: 2nd Anniversary (29 Dec 2026, Sol Beach, Elegushi).
-- From the organiser's site (loveintheboulevard.com, LITB Lagos page) and its ticket page on tikkets.io, read 25 Dec 2026.
-- Only General Access (final release) is on sale; every earlier wave and the group tickets are sold out with prices hidden,
-- so they're left off. Poster from the organiser's site. Past photos: the organiser's "Love in December" gallery (December 2025).

alter table public.events add column if not exists past_photos jsonb not null default '[]'::jsonb;
alter table public.events add column if not exists past_label text;

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types, max_capacity,
                           past_photos, past_label)
select p.id, 'Love in the Boulevard: 2nd Anniversary', 'love-in-the-boulevard-2nd-anniversary-2026',
       E'Two years of slow jams, singalongs and new connections, and Love in the Boulevard takes the party to the beach: twelve hours of R&B on the sand at Sol Beach, from golden hour to 4am. Speed dating, games and the Kiss Cam keep the night moving between your favourite songs.\n\nLine-up: Kwame Again, Pam Pam, Kwevo, AF DJ, Latitude and Champ.\nDress code: Afrocentric. Traditional or modern African-inspired.\n18+. Bring a valid ID.',
       'Party', 'physical', 'Sol Beach', 'Elegushi Private Beach, Gate 2, Lekki, Lagos',
       date '2026-12-29', date '2026-12-30', '16:00'::time, '04:00'::time,
       false, 18500, 'NGN', '/images/events/litb-2nd-anniversary-2026.jpg', 'public', 'published', 'event', 'Love in the Boulevard', true,
       'https://www.loveintheboulevard.com/locations/LITB-Lagos.html',
       '{"tickets": "https://tikkets.io/event/love-in-the-boulevard-2nd-anniversary", "website": "https://www.loveintheboulevard.com/", "instagram": "https://www.instagram.com/intheboulevard/"}'::jsonb,
       '[{"id": "general-final", "url": "https://tikkets.io/event/love-in-the-boulevard-2nd-anniversary", "name": "General access", "price": 18500, "about": "Admits 1 · Final release"}]'::jsonb,
       null,
       '["/images/events/past/love-in-december-1.jpg", "/images/events/past/love-in-december-2.jpg", "/images/events/past/love-in-december-3.jpg", "/images/events/past/love-in-december-4.jpg", "/images/events/past/love-in-december-5.jpg", "/images/events/past/love-in-december-6.jpg"]'::jsonb,
       'Love in December'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'love-in-the-boulevard-2nd-anniversary-2026');

select slug, venue_name, start_date, start_time, price, jsonb_array_length(ticket_types) as tiers, jsonb_array_length(past_photos) as past
  from public.events where slug = 'love-in-the-boulevard-2nd-anniversary-2026';
