-- 7 December 2026 (fourth update). Safe to re-run. Ticket types and direct checkouts for events Wanda lists.
-- Every price and link below was read today from the seller's own checkout (Nairabox, Jetron, Vayral, Dot360, Terra
-- Tickets, Eventpadi, Stampped, Mainland BlockParty, FrontDesk, Cene, Tix Africa, Wix/DMW, Àjọyọ̀). links.tickets is now
-- the checkout itself, never a homepage; a ticket type's own "url" opens its own checkout (a night, a day). "from" marks
-- a type whose price is a starting price; "sold_out" is copied from the seller. Types that had sold out are left out,
-- so the list is only what can be bought.
create or replace function pg_temp.set_tiers(p_slug text, p_tiers jsonb, p_price numeric, p_tickets text) returns void language sql as $$
  update public.events set ticket_types = p_tiers, price = coalesce(p_price, price),
         links = case when p_tickets is null then links else coalesce(links, '{}'::jsonb) || jsonb_build_object('tickets', p_tickets) end
   where slug = p_slug and curated and organizer_id in (select id from public.profiles where role = 'admin')
$$;

-- Retro December (Àjọyọ̀)
select pg_temp.set_tiers('retro-december-2026', '[
  {"id":"early","name":"Early bird","price":30000},
  {"id":"regular","name":"Regular","price":50000},
  {"id":"vip","name":"VIP","price":100000,"tag":"gold"},
  {"id":"signature","name":"Signature table","price":5000000,"tag":"black"},
  {"id":"platinum","name":"Platinum table","price":10000000,"tag":"black"},
  {"id":"royal","name":"Royal table","price":15000000,"tag":"black"}
]', 30000, 'https://ajoyo.org/events/c6536926-2230-4c2b-b4a7-019f551d0b7f');

-- Lagos feat. Paris (Nairabox checkout)
select pg_temp.set_tiers('lagos-feat-paris-2026', '[
  {"id":"regular","name":"Regular","price":39500},
  {"id":"regular-late","name":"Regular (last minute)","price":45000},
  {"id":"superfan","name":"Super Fan","price":100000,"about":"Front-stage, closest to the artists","tag":"gold"},
  {"id":"vip4","name":"VIP table for 4","price":1500000,"about":"Hennessy VS, 5 mixers, finger food, VIP entrance and bar","tag":"black"},
  {"id":"vip8","name":"VIP table for 8","price":1500000,"about":"Hennessy XO, 10 mixers, finger food, VIP entrance and bar","tag":"black"},
  {"id":"vvip4","name":"VVIP table for 4","price":6000000,"about":"Backstage entrance, drinks on the house, stage access, meet and greet","tag":"black"}
]', 39500, 'https://nairabox.com/events/lagos-featparis-festival');

-- STiiM Vol. 5: Overtime (Stampped)
select pg_temp.set_tiers('stiim-gamma-2026', '[{"id":"entry","name":"Entry","price":10000,"from":true}]', 10000, 'https://getstampped.com/event/stiim-overtime-lagos');

-- Wizkid Live in Abuja (Tix Africa checkout): the early bird and Gold Table have sold out
select pg_temp.set_tiers('wizkid-abuja-2026', '[{"id":"standard","name":"Standard","price":50000}]', 50000, 'https://tix.africa/discover/wizkid-live-abuja/checkout?step=tickets');

-- Mayorkun: 10 Years, 1 Mayor (Jetron, seats on a map): Side Balcony has sold out
select pg_temp.set_tiers('mayorkun-10-years-1-mayor-2026', '[
  {"id":"center-balcony","name":"Center Balcony","price":40000},
  {"id":"rear-floor","name":"Rear Floor","price":80000},
  {"id":"stage-front","name":"Stage Front","price":150000,"about":"Directly in front of the stage","tag":"gold"},
  {"id":"theatre-box","name":"Theatre Box","price":500000,"about":"Exclusive box seats","tag":"black"}
]', 40000, 'https://www.jetronticket.com/ten-years-of-mayorkun');

-- Adekunle Gold: The Greatest Showman (Jetron): seats from ₦50,000 to ₦500,000 have sold out
select pg_temp.set_tiers('adekunle-gold-greatest-showman-2026', '[
  {"id":"coco-money","name":"Coco Money","price":350000,"about":"Centre-floor seats. Gate B or D"},
  {"id":"gold","name":"Gold","price":1000000,"about":"Boxes and suites, VIP lounges, early entry, pre-show food, two drinks. Gate A","tag":"gold"}
]', 350000, 'https://www.jetronticket.com/ag-2026');

-- ICONIQ Fest Lagos (Vayral), one checkout a night
select pg_temp.set_tiers('iconiq-fest-2026', '[
  {"id":"bnxn","name":"Sat 19 Dec: BNXN","price":40000,"from":true,"about":"VIP ₦90,000. Tables ₦2,000,000 and ₦4,000,000","url":"https://event.vayralconnect.com/events/iconiq-fest-bnxn"},
  {"id":"fola","name":"Sun 20 Dec: FOLA","price":40000,"from":true,"about":"Artist pit ₦50,000. VIP ₦90,000. Tables ₦2,000,000 and ₦4,000,000","url":"https://event.vayralconnect.com/events/iconiqfestfola"},
  {"id":"oxlade","name":"Mon 21 Dec: Oxlade","price":35000,"from":true,"about":"Artist pit ₦50,000. VIP ₦80,000. Tables ₦2,000,000 and ₦4,000,000","url":"https://event.vayralconnect.com/events/iconiqfestoxlade"},
  {"id":"ruger","name":"Tue 22 Dec: Ruger","price":35000,"from":true,"about":"Artist pit ₦50,000. VIP ₦80,000. Tables ₦2,000,000 and ₦4,000,000","url":"https://event.vayralconnect.com/events/iconiq-fest-ruger"},
  {"id":"mrp","name":"Wed 23 Dec: Mr P, Thank You Concert","price":50000,"from":true,"about":"VIP ₦50,000. Tables ₦3,000,000 and ₦5,000,000","url":"https://event.vayralconnect.com/events/mr-p-thank-you-concert"}
]', 35000, 'https://event.vayralconnect.com/');

-- ICONIQ Fest Abuja is FOLA: Live in Abuja (Vayral), with its venue and time
select pg_temp.set_tiers('iconiq-fest-abuja-2026', '[
  {"id":"regular","name":"Regular","price":35000},
  {"id":"vip","name":"VIP","price":80000,"tag":"gold"},
  {"id":"silver","name":"Silver table","price":3000000,"tag":"black"},
  {"id":"platinum","name":"Platinum table","price":5000000,"tag":"black"}
]', 35000, 'https://event.vayralconnect.com/events/folaliveinabuja');
update public.events set venue_name = 'Bali Recreational Park', venue_address = 'Abuja', start_time = '18:00', end_time = '00:00'
 where slug = 'iconiq-fest-abuja-2026' and curated and venue_name = 'To be announced';

-- Davido: ORIADÉ, The Residency (DMW), one checkout a night; seats are picked on the map
select pg_temp.set_tiers('davido-oriade-residency-2026', '[
  {"id":"night-one","name":"Thu 17 Dec: Night One, the Legend night","price":80000,"from":true,"about":"Up to ₦2,000,000. Pick your seat on the map","url":"https://www.dmwhq.com/event-details/oriade-night-one"},
  {"id":"night-two","name":"Fri 18 Dec: Night Two","price":80000,"from":true,"about":"Up to ₦2,000,000. Pick your seat on the map","url":"https://www.dmwhq.com/event-details/oriade-night-two"},
  {"id":"finale","name":"Sat 19 Dec: The Finale, the Friend night","price":350000,"from":true,"about":"Up to ₦2,000,000. Pick your seat on the map","url":"https://www.dmwhq.com/event-details/oriade-finale"}
]', 80000, 'https://www.dmwhq.com/residency');

-- Detty December Fest (Dot360), one checkout a night
select pg_temp.set_tiers('detty-december-fest-2026', '[
  {"id":"wizkid","name":"Fri 18 Dec: Grand Opening ft. Wizkid","price":50000,"from":true,"about":"VIP seating ₦300,000. Tables from ₦10,000,000","url":"https://tix.dot360.co/event/detty-december-festival-grand-opening-event"},
  {"id":"lauryn-hill","name":"Mon 21 Dec: Ms. Lauryn Hill ft. YG Marley and Zion Marley","price":50000,"from":true,"about":"VIP seating ₦300,000. Tables from ₦10,000,000","url":"https://tix.dot360.co/event/lauryn-hill-ft-wyclef-jean-yg-marley-zion-marley"},
  {"id":"dj-tunez","name":"Thu 24 Dec: DJ Tunez and Friends, Christmas Eve","price":25000,"from":true,"about":"VIP ₦150,000. Tables from ₦3,000,000","url":"https://tix.dot360.co/event/detty-december-festival-christmas-eve-special"},
  {"id":"tungba","name":"Fri 25 Dec: Tungba Christmas","price":25000,"from":true,"about":"VIP seating ₦150,000. Tables from ₦6,000,000","url":"https://tix.dot360.co/event/detty-december-festival-christmas-eve-special-copy"},
  {"id":"summer-walker","name":"Sun 27 Dec: Summer Walker and Fridayy","price":50000,"from":true,"about":"VIP seating ₦300,000. Tables from ₦10,000,000","url":"https://tix.dot360.co/event/detty-december-fest-ft-summer-walker"},
  {"id":"young-thug","name":"Mon 28 Dec: Young Thug","price":50000,"from":true,"about":"VIP seating ₦300,000. Tables from ₦10,000,000","url":"https://tix.dot360.co/event/young-thug"}
]', 25000, 'https://tix.dot360.co/org/livespot/detty-december');

-- Street Souk 2026 (its own checkout): the early-bird weekenders have sold out; under-18 and 18+ cost the same
select pg_temp.set_tiers('street-souk-2026', '[
  {"id":"day1","name":"Day 1, Sat 19 Dec","price":13350,"about":"Special drops, surprise performances, Street Souk Session"},
  {"id":"day2","name":"Day 2, Sun 20 Dec","price":16000,"about":"Grand finale, Native NXT Tomorrow, NBA King of the Court final"},
  {"id":"weekender","name":"Weekender (both days)","price":26600,"tag":"gold"},
  {"id":"duo","name":"Weekender for 2","price":42500},
  {"id":"group4","name":"Weekender for 4","price":95500}
]', 13350, 'https://streetsouk.com/ss-convention');

-- Dance Èkó 2026 (its ticket page): Friends of Èkó has sold out
select pg_temp.set_tiers('dance-eko-2026', '[
  {"id":"general","name":"General access","price":20000,"from":true},
  {"id":"stage","name":"Stage access","price":100000,"from":true,"tag":"gold"}
]', 20000, 'https://danceeko.com/tickets');

-- SPINALL: Èkó Groove (Jetron): the early bird has sold out
select pg_temp.set_tiers('spinall-eko-groove-2026', '[
  {"id":"general","name":"General access","price":16150},
  {"id":"stage","name":"Stage access","price":32200,"about":"Near the stage","tag":"gold"},
  {"id":"table5","name":"Table of 5","price":1070100,"about":"5 access tags and ₦900,000 table credit","tag":"black"},
  {"id":"table10","name":"Table of 10","price":2140100,"about":"10 access tags and ₦1,800,000 table credit","tag":"black"}
]', 16150, 'https://www.jetronticket.com/ekogroovedec');

-- Elite Fest 2026 (FrontDesk), tables on their own page
select pg_temp.set_tiers('elite-fest-2026', '[
  {"id":"star","name":"Elite Star","price":50000,"about":"Festival entry"},
  {"id":"platinum","name":"Elite Platinum","price":100000,"about":"Entry, Elite Fest merch, cocktail vouchers, the premium area","tag":"gold"},
  {"id":"tables","name":"Tables for 8","about":"Pick your table on the map","tag":"black","url":"https://elitefest.theexhibit.co/"}
]', 50000, 'https://elitefest.pv.pro/events/elite-fest-2026');

-- ITORO! The Musical (Terra Tickets): plus 7.5% VAT at checkout
select pg_temp.set_tiers('itoro-the-musical', '[
  {"id":"regular","name":"Regular","price":40000},
  {"id":"vip","name":"VIP","price":80000,"tag":"gold"},
  {"id":"vvip","name":"VVIP","price":120000,"tag":"black"}
]', 40000, 'https://tickets.terrakulture.com/tickets/events/itoro-the-musical');

-- Tech Revolution Africa Summit 3.0 (Eventpadi): 3 tickets for the price of 2 on every type
select pg_temp.set_tiers('tech-revolution-africa-2027', '[
  {"id":"regular","name":"Regular","price":18000},
  {"id":"founder","name":"Startup founder","price":50000},
  {"id":"business","name":"Business","price":75000},
  {"id":"executive","name":"Executive","price":150000,"tag":"gold"},
  {"id":"premium","name":"Premium","price":250000,"tag":"black"}
]', 18000, 'https://app.eventpadi.com/tra2027');

-- Island BlockParty: Victony and Swaguu Live: Seyi Vibez (Mainland BlockParty): prices rise in waves
select pg_temp.set_tiers('victony-island-blockparty-2026', '[
  {"id":"rockstar","name":"Rockstar","price":18500,"from":true,"about":"General entry"},
  {"id":"legend","name":"Legend","price":60000,"from":true,"about":"Deck access and view, a free cocktail and merch","tag":"gold"},
  {"id":"section6","name":"Section for 6","price":1000000,"about":"Drinks included","tag":"black"},
  {"id":"section8","name":"Section for 8","price":2000000,"about":"Drinks included","tag":"black"},
  {"id":"section10","name":"Section for 10","price":3000000,"about":"Drinks included","tag":"black"}
]', 18500, 'https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/');
select pg_temp.set_tiers('seyi-vibez-swaguu-2026', '[
  {"id":"rockstar","name":"Rockstar","price":19500,"from":true,"about":"General access"},
  {"id":"legend","name":"Legend","price":60000,"from":true,"about":"Deck or stage access, a free cocktail and merch","tag":"gold"},
  {"id":"section6","name":"GTA Section","price":1000000,"about":"Drinks included","tag":"black"},
  {"id":"section8","name":"Back 2 U Section","price":2000000,"about":"Drinks included","tag":"black"},
  {"id":"section10","name":"Diamonds Section","price":3000000,"about":"Drinks included","tag":"black"}
]', 19500, 'https://mainlandblockparty.com/event/swaguu-live/');

-- Flytime (Cene, priced at checkout): each show's own page
select pg_temp.set_tiers('flytime-fest-2026', '[
  {"id":"day1","name":"Tue 22 Dec: Latto, A Boogie wit da Hoodie, Sexyy Red","url":"https://cene.xyz/event-details/003ddf-flytime-fest-2026-day-1-22-december"},
  {"id":"day2","name":"Wed 23 Dec: Babyface and Aṣa","url":"https://cene.xyz/event-details/2df2f5-flytime-fest-day-2-5-december"},
  {"id":"day3","name":"Thu 24 Dec: Wizkid and Ayra Starr","url":"https://cene.xyz/event-details/eabac0-flytime-fest-day-3-24-december"}
]', null, 'https://cene.xyz/explore-events');
select pg_temp.set_tiers('house-of-rnb-brandy-2026', '[]', null, 'https://cene.xyz/event-details/33a370-flytime-s-house-of-rnb-the-concert-20-december');
select pg_temp.set_tiers('rhythm-unplugged-2026', '[]', null, 'https://cene.xyz/event-details/ed5bb1-coca-cola-rhythm-unplugged-21-december');

-- Badagry to the World (Tix Africa event page)
select pg_temp.set_tiers('badagry-to-the-world-2026', '[]', null, 'https://tix.africa/discover/badagry-to-the-world-concert-2026');

-- YBNL: The Reunion sells in the FutureFest app (Get Pass), like the rest of Future Fest
select pg_temp.set_tiers('ybnl-the-reunion-2026', '[]', null, 'https://app.futurefest.live');

-- Detty Tours on Eventbrite sells in pounds (prices include Eventbrite's fee)
update public.events set currency = 'GBP', price = 48.38 where slug = 'eko-miami-beach-party-2026' and curated;
update public.events set currency = 'GBP', price = 49.46 where slug = 'drunch-in-the-city-2026' and curated;
update public.events set currency = 'GBP', price = 54.88 where slug = 'padel-and-pilates-2026' and curated;

-- not checkouts: a listings site, and an ended September listing (Eventbrite's December edition is in Abuja)
update public.events set links = links - 'tickets' where slug = 'next-chapter-launch-party-2026' and curated;
update public.events set links = links - 'tickets' - 'register' where slug = 'made-in-nigeria-exhibition-2026' and curated;
update public.events set description = replace(description, 'Visitors register on Eventbrite. ', 'Visitors: free entry. ')
 where slug = 'made-in-nigeria-exhibition-2026' and curated;

-- descriptions: prices now sit in the ticket list, so the old "to be announced" lines and outdated "from" prices go
update public.events set description = replace(replace(replace(replace(description,
    ' Prices: To be announced. Check back here soon.', ''), 'Prices: To be announced. Check back here soon.', 'Choose your ticket above.'),
    'Ticket prices: To be announced. Check back here soon.', 'Choose your ticket above.'), 'Day passes and prices: To be announced. Check back here soon.', 'Day passes in the FutureFest app.')
 where curated and slug in ('stiim-gamma-2026', 'mayorkun-10-years-1-mayor-2026', 'street-souk-2026', 'spinall-eko-groove-2026', 'house-of-rnb-brandy-2026',
   'badagry-to-the-world-2026', 'flytime-fest-2026', 'eko-miami-beach-party-2026', 'drunch-in-the-city-2026', 'padel-and-pilates-2026', 'ybnl-the-reunion-2026',
   'rhythm-unplugged-2026', 'future-fest-2026', 'kaytranada-future-fest-2026');
update public.events set description = replace(description, 'From ₦20,000, at tickets.terrakulture.com.', 'Regular ₦40,000, VIP ₦80,000, VVIP ₦120,000, plus 7.5% VAT. 20 shows from 26 December to 10 January, at 3pm and 7pm.')
 where slug = 'itoro-the-musical' and curated;
update public.events set description = replace(description, 'From ₦35,000, on lagosfeatparis.com.', 'From ₦39,500, on Nairabox.')
 where slug = 'lagos-feat-paris-2026' and curated;

notify pgrst, 'reload schema';
