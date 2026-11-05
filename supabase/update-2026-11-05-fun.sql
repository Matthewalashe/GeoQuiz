-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-05: fun and recreation (a member's request), and what's on.
--   1. Places: cinemas, a comedy club, spas, paintball, a water park and a leisure lake.
--   2. Events: Nollywood films in cinemas this November, and Detty December Fest.
-- Researched on 5 November 2026 from the venues' own pages and current guides. Where a price or
-- time wasn't confirmed, the listing says to check rather than guess. Safe to re-run.
-- Flytime Fest is left out until its 2026 dates are announced by the organisers.
-- ═══════════════════════════════════════════════════════════════

insert into public.cms_listings (id, name, category, subcategory, area, address, phone, website, instagram, lat, lng, description, tags, photos, status)
values
  ('fun-silverbird-galleria', 'Silverbird Cinemas, Silverbird Galleria', 'entertainment', 'Cinema', 'Victoria Island', '133 Ahmadu Bello Way', null, 'https://silverbirdcinemas.com/cinema/galleria/', 'silverbirdcinemas', null, null,
   E'One of Lagos’s best-known cinemas, inside the Silverbird Galleria on Ahmadu Bello Way.\n\nWhat’s here\n• New Hollywood and Nollywood releases\n• Snacks and drinks at the counter\n• Shops and places to eat in the Galleria\n\nBefore you go\nShowtimes and ticket prices change every week: check the Silverbird website for what’s showing today.',
   array['Cinema', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-silverbird-ikeja', 'Silverbird Cinemas, Ikeja City Mall', 'entertainment', 'Cinema', 'Ikeja', 'Ikeja City Mall, 174/194 Obafemi Awolowo Way, Alausa', null, 'https://silverbirdcinemas.com/', 'silverbirdcinemas', null, null,
   E'A Silverbird cinema in Ikeja City Mall, Alausa, easy to pair with shopping or a meal at the mall.\n\nWhat’s here\n• New Hollywood and Nollywood releases\n• Snacks and drinks at the counter\n• The rest of Ikeja City Mall around it\n\nBefore you go\nCheck the Silverbird website for today’s showtimes and prices.',
   array['Cinema', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-silverbird-festac', 'Silverbird Cinemas, Festival Mall', 'entertainment', 'Cinema', 'Festac', 'Festival Mall (Golden Tulip Hotel compound), Amuwo Odofin', null, 'https://silverbirdcinemas.com/', 'silverbirdcinemas', null, null,
   E'Silverbird’s cinema for Festac and Amuwo Odofin, in Festival Mall in the Golden Tulip Hotel compound.\n\nWhat’s here\n• New Hollywood and Nollywood releases\n• Snacks and drinks at the counter\n\nBefore you go\nCheck the Silverbird website for today’s showtimes and prices.',
   array['Cinema', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-filmhouse-surulere', 'Filmhouse IMAX, Leisure Mall Surulere', 'entertainment', 'Cinema', 'Surulere', 'Leisure Mall, Adeniran Ogunsanya Street', null, 'https://filmhouseng.com', 'filmhousecinemas', null, null,
   E'Filmhouse’s IMAX cinema in Leisure Mall, Surulere, with eight screens.\n\nWhat’s here\n• IMAX screenings of the big blockbusters\n• Eight screens of new Hollywood and Nollywood films\n• Snacks and drinks at the counter, and the mall around it\n\nBefore you go\nIMAX tickets cost more than regular ones. Check the Filmhouse website or app for showtimes and prices.',
   array['Cinema', 'IMAX', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-genesis-palms', 'Genesis Cinemas, The Palms Lekki', 'entertainment', 'Cinema', 'Lekki', 'The Palms Shopping Mall, Lekki-Epe Expressway, Maroko', null, 'https://genesiscinemas.com', 'genesiscinemas', null, null,
   E'Genesis Cinemas in The Palms Shopping Mall, one of the busiest malls on the Lekki side.\n\nWhat’s here\n• New Hollywood and Nollywood releases\n• Snacks and drinks at the counter\n• Shops and restaurants in The Palms\n\nBefore you go\nCheck the Genesis website for showtimes and prices.',
   array['Cinema', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-genesis-novare', 'Genesis Cinemas, Novare Mall Sangotedo', 'entertainment', 'Cinema', 'Ajah', 'Novare Mall, off Lekki-Epe Expressway, Sangotedo', null, 'https://genesiscinemas.com', 'genesiscinemas', null, null,
   E'The cinema for Ajah and Sangotedo, inside Novare Mall off the Lekki-Epe Expressway.\n\nWhat’s here\n• New Hollywood and Nollywood releases\n• Snacks and drinks at the counter\n\nBefore you go\nCheck the Genesis website for showtimes and prices.',
   array['Cinema', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-genesis-maryland', 'Genesis Cinemas, Maryland Mall', 'entertainment', 'Cinema', 'Maryland', 'Maryland Mall, Ikorodu Road, Anthony', null, 'https://genesiscinemas.com', 'genesiscinemas', null, null,
   E'Genesis Cinemas in Maryland Mall on Ikorodu Road, Anthony: central for the Mainland.\n\nWhat’s here\n• New Hollywood and Nollywood releases\n• Snacks and drinks at the counter\n\nBefore you go\nCheck the Genesis website for showtimes and prices.',
   array['Cinema', 'Movies', 'Nollywood', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-laughtercave', 'Laughtercave', 'entertainment', 'Comedy club', 'Ikoyi', '2nd Floor, Ikoyi Plaza, 31 Awolowo Road', '08141377174', null, 'laughtercave_', null, null,
   E'A stand-up comedy club in Ikoyi Plaza, with live shows twice a night.\n\nWhat’s here\n• Live stand-up comedy\n• Two shows on Tuesdays and Fridays, at 6 pm and 9 pm\n\nBefore you go\nCall 0814 137 7174 to reserve, and check their Instagram (@laughtercave_) for this week’s line-up.',
   array['Comedy', 'Stand-up', 'Night out', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-oriki-continental', 'ORÍKÌ Spa, Lagos Continental Hotel', 'spa', 'Spa', 'Victoria Island', 'Lagos Continental Hotel, Victoria Island', '+2349166010524', 'https://www.orikigroup.com/pages/spa-in-victoria-island-lagos', 'orikigroup', null, null,
   E'ORÍKÌ’s flagship spa, inside the Lagos Continental Hotel: a calm place to switch off for a few hours.\n\nWhat’s on offer\n• Massages: Swedish, Balinese aromatherapy, deep tissue, prenatal, foot reflexology and four-handed\n• Facials, body scrubs and wraps\n• Waxing, manicures and pedicures\n• Steam room and a couple’s suite\n• Packages, like “Peaceful Escape” (steam, body scrub, facial and massage)\n\nBefore you go\nBook ahead on +234 916 601 0524. Prices aren’t published, so ask when you book.',
   array['Spa', 'Massage', 'Relaxation', 'Wellness']::text[], array[]::text[], 'published'),

  ('fun-oriki-oriental', 'ORÍKÌ Spa, Oriental Hotel', 'spa', 'Spa', 'Victoria Island', '4th Floor, New Wing, Oriental Hotel, 3 Lekki Way', '+2347065101337', 'https://www.orikigroup.com/pages/spa-in-victoria-island-lagos', 'orikigroup', null, null,
   E'An ORÍKÌ spa on the 4th floor of the Oriental Hotel’s new wing.\n\nWhat’s on offer\n• Massages, facials, body scrubs and wraps\n• Waxing, manicures and pedicures\n• Steam bath and a couple’s suite\n• ORÍKÌ skincare products to buy\n\nBefore you go\nBook ahead on +234 706 510 1337. Ask for prices when you book.',
   array['Spa', 'Massage', 'Relaxation', 'Wellness']::text[], array[]::text[], 'published'),

  ('fun-oriki-ikate', 'ORÍKÌ Spa, The Bloc Ikate', 'spa', 'Spa', 'Lekki', 'The Bloc, 70 Kusenla Road, Ikate', '+2349121321557', 'https://www.orikigroup.com', 'orikigroup', null, null,
   E'An ORÍKÌ spa at The Bloc on Kusenla Road, Ikate.\n\nWhat’s on offer\n• Massages, facials, body scrubs and wraps\n• Waxing, manicures and pedicures\n• Spa packages for one or two\n\nBefore you go\nBook ahead on +234 912 132 1557. Ask for prices when you book.',
   array['Spa', 'Massage', 'Relaxation', 'Wellness']::text[], array[]::text[], 'published'),

  ('fun-oriki-lekki1', 'ORÍKÌ Spa, Lekki Phase 1', 'spa', 'Spa', 'Lekki Phase 1', 'Plot 1, Block 12, Admiralty Road', '+2348022467339', 'https://www.orikigroup.com/pages/spa-in-lekki-phase-1', 'orikigroup', null, null,
   E'An ORÍKÌ spa on Admiralty Road, Lekki Phase 1.\n\nWhat’s on offer\n• Massages, facials, body scrubs and wraps\n• Waxing, manicures and pedicures\n• Spa packages, including couples\n\nBefore you go\nBook ahead on +234 802 246 7339. Ask for prices when you book.',
   array['Spa', 'Massage', 'Relaxation', 'Wellness']::text[], array[]::text[], 'published'),

  ('fun-leisure-paintball', 'Leisure Sports Paintball', 'entertainment', 'Paintball', 'Lekki', '39 Kusenla Road, by Chisco bus stop, Ikate Elegushi', null, null, null, null, null,
   E'Outdoor paintball in Ikate Elegushi, good for groups of friends, team outings and birthdays.\n\nWhat’s here\n• Paintball games in teams\n• Gear provided\n\nBefore you go\nGroups usually book ahead. Prices and opening hours aren’t published, so call or visit first.',
   array['Paintball', 'Groups', 'Team outing', 'Fun']::text[], array[]::text[], 'published'),

  ('fun-lekki-leisure-lake', 'Lekki Leisure Lake', 'entertainment', 'Leisure lake', 'Lekki', 'Lekki', null, null, null, null, null,
   E'A lakeside spot for water sports and a slow afternoon out.\n\nWhat’s here\n• Jet skiing and boat rides\n• Picnic areas\n• Beach access\n\nBefore you go\nPrices aren’t published: ask at the gate for jet ski and boat ride rates.',
   array['Jet ski', 'Boat rides', 'Picnic', 'Fun']::text[], array[]::text[], 'published')
on conflict (id) do update set
  name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, address = excluded.address,
  phone = excluded.phone, website = excluded.website, instagram = excluded.instagram, description = excluded.description, tags = excluded.tags, status = excluded.status;

-- Upbeat and Omu Resort are already listed: say what they offer for fun seekers
update public.cms_listings set tags = array(select distinct unnest(coalesce(tags, array[]::text[]) || array['Fun', 'Go-karts']))
where status = 'published' and name in ('Upbeat Recreation Centre', 'Omu Resort');

-- ── What's on ──
insert into public.event_categories (name) values ('Movie'), ('Music festival'), ('Comedy') on conflict (name) do nothing;

-- posted by the Wanda team (the official @Wanda account once it exists, otherwise Matthew)
with team as (
  select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (slug, title, category, venue_name, venue_address, start_date, end_date, start_time, is_free, price, description) as (values
  ('loving-itohan-in-cinemas-2026', 'Loving Itohan (in cinemas)', 'Movie', 'Cinemas across Nigeria', 'Showing nationwide', date '2026-11-06', date '2026-11-30', null::text, false, null::numeric,
   E'A Nollywood romantic drama starring Nancy Isime and Uzor Arukwe, in cinemas across Nigeria from 6 November 2026.\n\nWhere to watch\nSilverbird, Filmhouse and Genesis cinemas in Lagos: check their websites or apps for showtimes near you.'),
  ('dear-ajayi-in-cinemas-2026', 'Dear Ajayi (in cinemas)', 'Movie', 'Cinemas across Nigeria', 'Showing nationwide', date '2026-11-13', date '2026-11-30', null, false, null,
   E'A Nollywood film opening wide in cinemas across Nigeria on 13 November 2026.\n\nWhere to watch\nSilverbird, Filmhouse and Genesis cinemas in Lagos: check their websites or apps for showtimes near you.'),
  ('no-fury-in-cinemas-2026', 'No Fury (in cinemas)', 'Movie', 'Cinemas across Nigeria', 'Showing nationwide', date '2026-11-01', date '2026-11-30', null, false, null,
   E'A Nollywood film headlined by Jim Iyke and Nse Ikpe-Etim, showing in cinemas across Nigeria through November 2026.\n\nWhere to watch\nSilverbird, Filmhouse and Genesis cinemas in Lagos: check their websites or apps for showtimes near you.'),
  ('the-beacon-man-in-cinemas-2026', 'The Beacon Man (in cinemas)', 'Movie', 'Silverbird Cinemas', 'Silverbird cinemas in Lagos', date '2026-11-06', date '2026-11-30', null, false, null,
   E'A Nollywood drama in English and Yoruba, listed by Silverbird Cinemas from 6 November 2026.\n\nWhere to watch\nSilverbird Galleria (Victoria Island), Ikeja City Mall and Festival Mall: check silverbirdcinemas.com for showtimes.'),
  ('detty-december-fest-2026', 'Detty December Fest 2026', 'Music festival', 'Detty December Village', 'Ilubirin, Lagos Island', date '2026-12-18', date '2026-12-30', null, false, 50000,
   E'Thirteen days of music on two stages at the Detty December Village, Ilubirin, Lagos Island.\n\nLine-up so far\n• 18 December, opening night: Wizkid\n• DJ Tunez\n• 25 December: Lagos Strings orchestra\nMore acts are still to be announced.\n\nTickets\nFrom ₦50,000, on the official site, dettydecfest.com.')
)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, is_free, price, currency, visibility, status, kind, organizer_name)
select team.id, r.title, r.slug, r.description, r.category, 'physical', r.venue_name, r.venue_address, r.start_date, r.end_date, r.start_time, r.is_free, r.price, 'NGN', 'public', 'published', 'event', 'Wanda'
from rows r cross join team
where not exists (select 1 from public.events e where e.slug = r.slug);
