-- 7 December 2026 (fifth update). Safe to re-run. Organiser logos, the organisers' own artwork, and ticket types read
-- today from each seller's checkout (Obi's House, Dot360, Eventporte, Jetron, Tix Africa). Prices are the seller's
-- price before its booking fee. Also: Kenny Blaq starts at 4pm (the 2026 poster), Laolu Gbenjo's concert is at
-- White Stone Elite, Oniru (his ticket page), AfroJazz Fest's times and line-up, Next Chapter's line-up.
create or replace function pg_temp.set_tiers(p_slug text, p_tiers jsonb, p_price numeric, p_tickets text) returns void language sql as $$
  update public.events set ticket_types = p_tiers, price = coalesce(p_price, price),
         links = case when p_tickets is null then links else coalesce(links, '{}'::jsonb) || jsonb_build_object('tickets', p_tickets) end
   where slug = p_slug and curated and organizer_id in (select id from public.profiles where role = 'admin')
$$;
create or replace function pg_temp.set_event(p_slug text, p_patch jsonb) returns void language plpgsql as $$
begin
  update public.events e set
    organizer_logo_url = coalesce(p_patch->>'logo', e.organizer_logo_url),
    image_url = coalesce(p_patch->>'image', e.image_url),
    description = coalesce(p_patch->>'description', e.description),
    start_time = coalesce(p_patch->>'start_time', e.start_time),
    venue_name = coalesce(p_patch->>'venue_name', e.venue_name),
    venue_address = coalesce(p_patch->>'venue_address', e.venue_address),
    is_free = coalesce((p_patch->>'is_free')::boolean, e.is_free),
    links = coalesce(e.links, '{}'::jsonb) || coalesce(p_patch->'links', '{}'::jsonb)
  where e.slug = p_slug and e.curated and e.organizer_id in (select id from public.profiles where role = 'admin');
end $$;

-- Logos (and Laolu Gbenjo's own photo)
select pg_temp.set_event(s, jsonb_build_object('logo', l)) from (values
  ('obis-house-2026', '/images/organisers/obis-house.jpg'),
  ('retro-december-2026', '/images/organisers/ajoyo.jpg'),
  ('kenny-blaq-reckless-2026', '/images/organisers/reckless-festival.jpg'),
  ('the-four-in-cinemas-2026', '/images/organisers/faan-tv.jpg'),
  ('alo-once-upon-a-song-2026', '/images/organisers/afrovibes-africa.jpg'),
  ('eko-miami-beach-party-2026', '/images/organisers/detty-tours.jpg'),
  ('drunch-in-the-city-2026', '/images/organisers/detty-tours.jpg'),
  ('padel-and-pilates-2026', '/images/organisers/detty-tours.jpg'),
  ('ogudu-run-rave-2026', '/images/organisers/ogudu-run-club.jpg'),
  ('the-chace-2026', '/images/organisers/ace-bikers-club.jpg'),
  ('silent-book-club-vi-december-2026', '/images/organisers/silent-book-club-vi.jpg'),
  ('made-in-nigeria-exhibition-2026', '/images/organisers/bevent.jpg'),
  ('detty-fly-yard-party-2026', '/images/organisers/flyaallo.jpg'),
  ('afrojazz-fest-2026', '/images/organisers/afrojazz-fest.jpg'),
  ('the-feast-festival-2026', '/images/organisers/the-feast-experience.jpg'),
  ('lagos-tech-fest-2027', '/images/organisers/eventhive.jpg'),
  ('laolu-gbenjo-gratitude-concert-2026', '/images/organisers/laolu-gbenjo.jpg')
) as v(s, l);

-- The organisers' own artwork, sharper than what was there
select pg_temp.set_event(s, jsonb_build_object('image', '/images/events/' || s || '-artwork.jpg')) from (values
  ('kenny-blaq-reckless-2026'), ('retro-december-2026'), ('alo-once-upon-a-song-2026'), ('eko-miami-beach-party-2026'),
  ('drunch-in-the-city-2026'), ('padel-and-pilates-2026'), ('silent-book-club-vi-december-2026'),
  ('detty-fly-yard-party-2026'), ('next-chapter-launch-party-2026')
) as v(s);

-- Obi's House: one checkout a night (28 December is not on sale yet; 7 December is tonight)
select pg_temp.set_tiers('obis-house-2026', '[
  {"id":"dec14","name":"Mon 14 Dec","price":80000,"from":true,"about":"Walk-in ₦80,000 (₦100,000 at the gate). Tables for 4 ₦750,000, for 10 ₦2,000,000, for 15 from ₦3,500,000","url":"https://obishouseglobal.com/tickets#event=0f4f1652-22f0-4877-8938-d81158e5d4c9"},
  {"id":"dec21","name":"Mon 21 Dec","price":80000,"from":true,"about":"Walk-in ₦80,000 (₦100,000 at the gate). Tables for 4 ₦750,000, for 10 ₦2,000,000, for 15 from ₦3,500,000","url":"https://obishouseglobal.com/tickets#event=a7b5c744-8148-4545-b29b-1f35c5ebccbb"},
  {"id":"jan04","name":"Mon 4 Jan","price":80000,"from":true,"about":"Walk-in ₦80,000 (₦100,000 at the gate). Tables for 4 ₦750,000, for 10 ₦2,000,000, for 15 from ₦3,500,000","url":"https://obishouseglobal.com/tickets#event=42f23bb5-cf18-48e6-ba10-6bb9a9b95274"}
]', 80000, 'https://obishouseglobal.com/tickets#event=0f4f1652-22f0-4877-8938-d81158e5d4c9');
select pg_temp.set_event('obis-house-2026', jsonb_build_object('venue_address', '1221b Ahmadu Bello Way, Victoria Island'));

-- ÀLÓ: Once Upon a Song (Dot360)
select pg_temp.set_tiers('alo-once-upon-a-song-2026', '[
  {"id":"chorus","name":"Chorus (Regular)","price":40000},
  {"id":"story-keeper","name":"Story Keeper (VIP)","price":100000,"tag":"gold"},
  {"id":"royal-court","name":"Royal Court table","price":2500000,"about":"A whole table for 8","tag":"black"}
]', 40000, 'https://tix.dot360.co/event/a-lo-once-upon-a-song');

-- AfroJazz Fest (Eventporte; tables on the festival's own floor plan)
select pg_temp.set_tiers('afrojazz-fest-2026', '[
  {"id":"regular","name":"Regular","price":40000,"about":"Standing"},
  {"id":"group5","name":"Group of 5 (Regular)","price":175000,"about":"Standing, for 5"},
  {"id":"vip","name":"VIP","price":95000,"about":"A seat","tag":"gold"},
  {"id":"vvip","name":"VVIP","price":250000,"about":"Priority entry, a welcome canapé and drink, a seat at a table, chops and a drink","tag":"gold"},
  {"id":"tables","name":"Table packages","about":"For 6 to 12 guests. Pick your table on the floor plan","tag":"black","url":"https://afrojazzfest.org/reserve"}
]', 40000, 'https://www.eventporte.com/event/tickets/AfroJazzFest');
select pg_temp.set_event('afrojazz-fest-2026', jsonb_build_object('start_time', '17:00', 'venue_address', '1 Amore Street, Lekki', 'description',
'AfroJazz Fest: To the Roots, an evening of African rhythm and jazz in the open air at Amore Gardens, Lekki, pioneered by the saxophonist Koye Sax.

Line-up
Koye Sax, Lagbaja, The Cavemen and Falana.

When
Wednesday 23 December 2026. Doors open at 5pm, music from 7pm till 11:30pm.

Where
Amore Gardens, 1 Amore Street, Lekki'));

-- FLYAALLO Detty Fly Yard Party (Jetron)
select pg_temp.set_tiers('detty-fly-yard-party-2026', '[
  {"id":"fly-fam","name":"Fly Fam","price":0,"about":"Entry till 8pm, first come, first served"},
  {"id":"general","name":"General access","price":7450,"about":"After 8pm"}
]', 0, 'https://www.jetronticket.com/flyaallo-detty-yard-party-and-pop-up');
select pg_temp.set_event('detty-fly-yard-party-2026', '{"is_free": false}');

-- Laolu Gbenjo: Gratitude Concert 2026 (Tix Africa)
select pg_temp.set_tiers('laolu-gbenjo-gratitude-concert-2026', '[
  {"id":"regular","name":"Regular","price":25000},
  {"id":"vip","name":"VIP","price":200000,"tag":"gold"},
  {"id":"vvip-classic","name":"VVIP Classic table","price":2000000,"about":"For 10, behind the front-row tables","tag":"black"},
  {"id":"vvip-premium","name":"VVIP Premium table","price":3000000,"about":"For 10, front-stage tables","tag":"black"}
]', 25000, 'https://tix.africa/discover/graititudeconcert2026/checkout?step=tickets');
select pg_temp.set_event('laolu-gbenjo-gratitude-concert-2026', jsonb_build_object('start_time', '18:00', 'venue_name', 'White Stone Elite', 'venue_address', 'Oniru, Lagos',
  'links', jsonb_build_object('website', 'https://laolugbenjo.com'), 'description',
'Gratitude 2026, Laolu Gbenjo’s end-of-year concert of gospel worship, praise and thanksgiving.

When
Monday 28 December 2026, 6pm to 11pm.

Where
White Stone Elite, Oniru

Enquiries
Enquiries: 0913 666 6691 or 0916 902 2000. Email info@laolugbenjo.com.'));

-- Lagos Tech Fest 2027 (Tix Africa)
select pg_temp.set_tiers('lagos-tech-fest-2027', '[
  {"id":"white","name":"White Pass","price":7500,"about":"The main event, 23 February"},
  {"id":"yellow","name":"Yellow Pass","price":75000,"about":"The main event and After Dark"},
  {"id":"blue","name":"Blue Pass","price":100000,"about":"The main event, After Dark and the Leadership Roundtable","tag":"gold"},
  {"id":"purple","name":"Purple Pass, for 4","price":350000,"about":"A company pass for 4: every part of the festival","tag":"black"}
]', 7500, 'https://tix.africa/discover/lagos-tech-fest-2027/checkout?step=tickets');

-- Kenny Blaq: 4pm till dawn (the 2026 poster); tickets on Ariiya, linked from kennyblaq.com
update public.events set start_time = '16:00', description = replace(description, '3pm till dawn', '4pm till dawn'),
       links = coalesce(links, '{}'::jsonb) || '{"tickets":"https://www.ariiyatickets.com/event/kennyblaq-reckless-music-comedy-festival/","website":"https://kennyblaq.com/reckless/"}'
 where slug = 'kenny-blaq-reckless-2026' and curated and organizer_id in (select id from public.profiles where role = 'admin');

-- The Four: the film's own page at Filmhouse, where showtimes are booked
select pg_temp.set_event('the-four-in-cinemas-2026', '{"links": {"tickets": "https://www.filmhouseng.com/movies/thefour-2026?location=all&locationKey=all"}}');

-- Next Chapter: the line-up is out
update public.events set description = replace(description, 'Tickets
Artists, DJs and prices: To be announced. Check back here soon.', 'Line-up
Wavestar performs live. On the decks: D24, DJ Tonye, DJ Tams, DJ Rindeezy and DJ Primeau.

Tickets
Prices: To be announced. Check back here soon.')
 where slug = 'next-chapter-launch-party-2026' and curated and organizer_id in (select id from public.profiles where role = 'admin');

notify pgrst, 'reload schema';
