-- 30 December 2026. Safe to re-run.
-- Greater Lagos Countdown 2027 at its five venues: the main page (Tafawa Balewa Square, with every line-up) and a page each
-- for Ikeja, Ikorodu, Epe and Badagry. Venues from the Lagos State poster; line-ups as published on 30 December 2026.

insert into public.events (organizer_id, title, slug, category, venue_type, start_date, is_free, price, currency, visibility, status, kind, curated)
select m.organizer_id, 'Greater Lagos Countdown 2027: ' || v.area, 'greater-lagos-countdown-2027-' || lower(v.area), m.category, 'physical', m.start_date, true, 0, 'NGN', 'public', 'published', 'event', true
  from public.events m
 cross join (values ('Ikeja'), ('Ikorodu'), ('Epe'), ('Badagry')) as v(area)
 where m.slug = 'greater-lagos-countdown-2026'
   and not exists (select 1 from public.events e where e.slug = 'greater-lagos-countdown-2027-' || lower(v.area));

update public.events
   set title = 'Greater Lagos Countdown 2027',
       description = $t$Burna Boy, Olamide, 2Baba and Kizz Daniel lead the Greater Lagos Countdown into 2027, with four more stages in Ikeja, Ikorodu, Epe and Badagry. It is the 10th edition, and the whole state counts down together. Come hungry: the Balogun After Dark night market opens at 5pm.

Line-up at Tafawa Balewa Square, Lagos Island
• Burna Boy
• Olamide
• 2Baba
• D’banj
• Kizz Daniel
• Adekunle Gold
• Wande Coal
• Phyno
• Naira Marley
• Teni
• Tekno
• Bella Shmurda
• Zlatan
• Fola
• Shoday
• L.A.X
• Solana
• Koyesax
• Loud Urban Choir
• DJ Neptune
• DJ Lambo
• DJ Six7even
• Uncle Bubu
• DJ Bola

Hosts at Tafawa Balewa Square
Mojibade Sosanya, Matilda Duncan and Shody

Line-up at JJT Park, Alausa, Ikeja
Adewale Ayuba, Joeboy, M.I Abaga, Niniola, Sean Tizzle, Styl-Plus and Terry Apala

Line-up at Ikorodu Town Hall
CDQ and Small Doctor

Line-up at Epe Recreation Centre
Reminisce

Line-up at Badagry Grammar School
Iyanya and Portable$t$,
       image_url = '/images/events/greater-lagos-countdown-2027-official.jpg'
 where slug = 'greater-lagos-countdown-2026';

update public.events e
   set description = v.description, venue_name = v.venue, venue_address = v.address, image_url = v.image
  from (values
    ('greater-lagos-countdown-2027-ikeja', 'Johnson Jakande Tinubu (JJT) Park', 'Alausa, Ikeja, Lagos', '/images/events/greater-lagos-countdown-2027-ikeja.jpg',
     $t$The Lagos Mainland crosses into 2027 with Joeboy, M.I Abaga, Niniola and Fuji star Adewale Ayuba in Ikeja. Styl-Plus and Sean Tizzle bring the songs everyone knows by heart, and Gbenga Adeyinka keeps the crowd laughing.

Line-up
• Adewale Ayuba
• Joeboy
• M.I Abaga
• Niniola
• Sean Tizzle
• Styl-Plus
• Terry Apala

Host
Gbenga Adeyinka$t$),
    ('greater-lagos-countdown-2027-ikorodu', 'Ikorodu Town Hall', 'Ikorodu, Lagos', '/images/events/greater-lagos-countdown-2027-ikorodu.jpg',
     $t$CDQ and Small Doctor bring the street anthems home as Ikorodu counts down to 2027 on its own stage. Just your people, your town and the new year.

Line-up
• CDQ
• Small Doctor$t$),
    ('greater-lagos-countdown-2027-epe', 'Epe Recreation Centre', 'Epe, Lagos', '/images/events/greater-lagos-countdown-2027-epe.jpg',
     $t$Reminisce headlines the countdown to 2027 in Epe. The Alaga Ibile himself, live, as the new year comes in by the lagoon.

Line-up
• Reminisce$t$),
    ('greater-lagos-countdown-2027-badagry', 'Badagry Grammar School', 'Badagry, Lagos', '/images/events/greater-lagos-countdown-2027-badagry.jpg',
     $t$Iyanya and Portable take Badagry into 2027. Expect Kukere, Zazoo and a coastal town dancing its way into the new year.

Line-up
• Iyanya
• Portable$t$)
  ) as v(slug, venue, address, image, description)
 where e.slug = v.slug;

-- the same start, organiser, tickets and posters everywhere
update public.events
   set start_time = '19:00', organizer_name = 'Lagos State Government',
       links = '{"register": "https://tix.africa/discover/lagoscountdown2027"}'::jsonb,
       ticket_types = case when slug = 'greater-lagos-countdown-2026' then '[
         {"id": "regular", "name": "Regular", "about": "Register before you go", "price": 0, "url": "https://tix.africa/discover/lagoscountdown2027"},
         {"id": "golden-circle", "tag": "gold", "name": "VIP Golden Circle", "about": "Reserved table seat by the stage, priority parking and entry, food and drinks", "price": 100000, "url": "https://tix.africa/discover/lagoscountdown2027"}
       ]'::jsonb else '[
         {"id": "regular", "name": "Regular", "about": "Register before you go", "price": 0, "url": "https://tix.africa/discover/lagoscountdown2027"}
       ]'::jsonb end,
       past_photos = case slug
         when 'greater-lagos-countdown-2026' then '["/images/events/countdown-2027/burna-boy.jpg", "/images/events/countdown-2027/2baba.jpg", "/images/events/countdown-2027/dbanj.jpg", "/images/events/countdown-2027/adekunle-gold.jpg", "/images/events/countdown-2027/wande-coal.jpg", "/images/events/countdown-2027/phyno.jpg", "/images/events/countdown-2027/naira-marley.jpg", "/images/events/countdown-2027/tekno.jpg", "/images/events/countdown-2027/zlatan.jpg", "/images/events/countdown-2027/fola.jpg", "/images/events/countdown-2027/shoday.jpg", "/images/events/countdown-2027/lax.jpg", "/images/events/countdown-2027/solana.jpg"]'::jsonb
         when 'greater-lagos-countdown-2027-ikeja' then '["/images/events/countdown-2027/adewale-ayuba.jpg", "/images/events/countdown-2027/joeboy.jpg", "/images/events/countdown-2027/mi-abaga.jpg", "/images/events/countdown-2027/sean-tizzle.jpg", "/images/events/countdown-2027/styl-plus.jpg", "/images/events/countdown-2027/terry-apala.jpg"]'::jsonb
         else '["/images/events/greater-lagos-countdown-2027-official.jpg", "/images/events/greater-lagos-countdown-2027-lineup.jpg"]'::jsonb end,
       past_label = case when slug in ('greater-lagos-countdown-2026', 'greater-lagos-countdown-2027-ikeja') then 'The line-up' else 'Posters' end,
       updated_at = now()
 where slug = 'greater-lagos-countdown-2026' or slug like 'greater-lagos-countdown-2027-%';

select title, venue_name, start_time, image_url, jsonb_array_length(ticket_types) as tickets, jsonb_array_length(past_photos) as pictures
  from public.events
 where slug like 'greater-lagos-countdown-%'
 order by slug;
