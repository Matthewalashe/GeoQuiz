-- 30 November 2026. Safe to re-run. Official artwork and details for December events, from the organisers' own
-- sites (wizkid.tix.africa, outlawville.world and mainlandblockparty.com, iconiqfest.com, theexperiencelagos.com,
-- dettydecfest.com) and the Lagos State Government's December calendar (venues for Simi, Badagry to the World and
-- Diaspora Fest). Each event links to the organiser's site and, where they sell them, the official tickets.

update public.events set image_url = '/images/events/wizkid-abuja-2026-official.jpg', source_url = 'https://wizkid.tix.africa', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://wizkid.tix.africa", "tickets": "https://tix.africa/discover/wizkid-live-abuja/checkout?step=tickets"}'::jsonb, organizer_name = 'Live Out Loud Music Festival', description = 'Wizkid headlines the Live Out Loud Music Festival at Eagle Square, Abuja, five days before he opens Detty December Fest in Lagos.

When
Sunday 13 December 2026.

Where
Eagle Square, Central Business District, Abuja

Tickets
On the official site, wizkid.tix.africa (Tix Africa).'
 where slug = 'wizkid-abuja-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/victony-bonfire-2026-official.jpg', source_url = 'https://mainlandblockparty.com/event/capital-blockparty-the-bonfire-experience/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://outlawville.world", "instagram": "mainlandblockparty", "tickets": "https://mainlandblockparty.com/event/capital-blockparty-the-bonfire-experience/"}'::jsonb, organizer_name = 'Victony, with Mainland BlockParty', description = 'Victony brings The Bonfire Experience to three cities this December, Abuja, Port Harcourt and Lagos (then Ghana on 28 December), presented by The Plug and Mainland BlockParty. This is Capital BlockParty, the Abuja night.

When
Friday 4 December 2026, from 8pm.

Where
Abuja. Venue: To be announced. Check back here soon.

Tickets
• Rockstar (general entry): ₦18,500 (early bird ₦10,000, sold out)
• Legend (deck with a view, a free cocktail and merch): ₦75,000
• Sections: for 6 ₦1,000,000, for 8 ₦2,000,000, for 10 ₦3,000,000, drinks included
On mainlandblockparty.com.', start_time = '20:00'
 where slug = 'victony-bonfire-abuja-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/victony-bonfire-2026-official.jpg', source_url = 'https://mainlandblockparty.com/event/garden-blockparty-the-bonfire-experience/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://outlawville.world", "instagram": "mainlandblockparty", "tickets": "https://mainlandblockparty.com/event/garden-blockparty-the-bonfire-experience/"}'::jsonb, organizer_name = 'Victony, with Mainland BlockParty', description = 'Victony brings The Bonfire Experience to three cities this December, Abuja, Port Harcourt and Lagos (then Ghana on 28 December), presented by The Plug and Mainland BlockParty. This is Garden BlockParty, the Port Harcourt night.

When
Saturday 5 December 2026, from 8pm.

Where
Port Harcourt. Venue: To be announced. Check back here soon.

Tickets
• Rockstar (general entry): from ₦5,000, now ₦7,500
• Legend (stage access, priority entry and a free cocktail): ₦40,000 (early bird ₦35,000)
• Seated sections with drinks: for 5 ₦500,000, for 6 ₦750,000, for 8 ₦1,000,000
On mainlandblockparty.com.', start_time = '20:00'
 where slug = 'victony-bonfire-ph-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/victony-bonfire-2026-official.jpg', source_url = 'https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://outlawville.world", "instagram": "mainlandblockparty", "tickets": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/"}'::jsonb, organizer_name = 'Victony, with Mainland BlockParty', description = 'Victony brings The Bonfire Experience to three cities this December, Abuja, Port Harcourt and Lagos (then Ghana on 28 December), presented by The Plug and Mainland BlockParty. This is Island BlockParty, the Lagos night.

When
Saturday 26 December 2026, from 8pm.

Where
Lagos Island. Venue: To be announced. Check back here soon.

Tickets
• Rockstar (general entry): ₦18,500 (early bird ₦10,000)
• Legend (deck with a view, a free cocktail and merch): from ₦60,000
• Sections: for 6 ₦1,000,000, for 8 ₦2,000,000, for 10 ₦3,000,000, drinks included
On mainlandblockparty.com.', start_time = '20:00'
 where slug = 'victony-island-blockparty-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/seyi-vibez-swaguu-2026-official.jpg', source_url = 'https://mainlandblockparty.com/event/swaguu-live/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://mainlandblockparty.com/event/swaguu-live/", "instagram": "mainlandblockparty", "tickets": "https://mainlandblockparty.com/event/swaguu-live/"}'::jsonb, organizer_name = 'Mainland BlockParty and The Plug', description = 'Seyi Vibez takes over Tafawa Balewa Square for Swaguu Live in Concert: the hits, the energy and thousands of fans singing every word. On the Lagos State Government’s December 2026 calendar.

When
Tuesday 29 December 2026, 5pm to 3am.

Where
Tafawa Balewa Square (TBS), Lagos Island

Tickets
• Rockstar (general access): ₦19,500 to ₦22,500 (early bird ₦15,000)
• Legend (deck or stage access, a view, a free cocktail and merch): ₦60,000 to ₦100,000
• Sections with drinks: for 6 ₦1,000,000, for 8 ₦2,000,000, for 10 ₦3,000,000
On mainlandblockparty.com and seyiswaguulive.com.', start_time = '17:00'
 where slug = 'seyi-vibez-swaguu-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/iconiq-fest-2026-official.jpg', source_url = 'https://www.iconiqfest.com/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.iconiqfest.com", "instagram": "iconiqfest", "x": "iconiqfest", "tiktok": "iconiqfest", "tickets": "https://www.iconiqfest.com"}'::jsonb, organizer_name = 'ICONIQ FEST (produced by Tobems)', description = 'ICONIQ FEST opens in Abuja with FOLA’s Cloud 9 concert, the first of six nights in two cities, before five headline nights at The Lekki Coliseum in Lagos.

When
Wednesday 16 December 2026. Doors close at 10pm.

Where
Abuja. Venue: To be announced. Check back here soon.

Tickets
On iconiqfest.com. Enquiries: 0706 584 3065.'
 where slug = 'iconiq-fest-abuja-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/iconiq-fest-2026-official.jpg', source_url = 'https://www.iconiqfest.com/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.iconiqfest.com", "instagram": "iconiqfest", "x": "iconiqfest", "tiktok": "iconiqfest", "tickets": "https://www.iconiqfest.com"}'::jsonb, organizer_name = 'ICONIQ FEST (produced by Tobems)', description = 'Five nights, one headliner a night, at The Lekki Coliseum, after the festival opens in Abuja on 16 December.

Line-up
• 19 December: BNXN, The Captain: Still In Charge
• 20 December: FOLA, Cloud 9
• 21 December: Oxlade, Plug The Ox
• 22 December: Ruger, BlownBoy
• 23 December: Mr P, The OG Thank You Concert

When
Saturday 19 to Wednesday 23 December 2026. Doors close at 10pm.

Tickets
On iconiqfest.com. Enquiries: 0706 584 3065.'
 where slug = 'iconiq-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/the-experience-2026-official.jpg', source_url = 'https://theexperiencelagos.com/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://theexperiencelagos.com", "instagram": "theexperiencelagos", "x": "theexperiencelg", "tiktok": "theexperiencelagos"}'::jsonb, organizer_name = 'The Experience (House On The Rock)', description = 'The 21st Experience, a free, all-night gospel concert convened every year by Pastor Paul Adefarasin of House On The Rock, with some of the best-loved worship leaders from Nigeria and around the world. This year’s theme: Jesus, The Rock.

Line-up
Israel Houghton, Travis Greene, Nathaniel Bassey, Onos Ariyo, Tolu Odukoya, Dunsin Oyekan, Moses Bliss, Joe Mettle, Sonnie Badu, Tim Godfrey, Bidemi Olaoba, Sunmisola Agbebi, Mr. M & Revelation, Oncemore Six, Blessing Lopez, Kaestrings, Emma OMG, Eno Michael, IB Quake and LMGC.

When
Friday 4 December 2026, 6pm to dawn.

Where
Tafawa Balewa Square (TBS), Onikan, Lagos

The overflow
Sunday 6 December, 9am, at The Rock Cathedral, Lekki.

Tickets
Free to attend.', start_time = '18:00', is_free = true
 where slug = 'the-experience-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/detty-december-fest-2026-official.jpg', source_url = 'https://dettydecfest.com/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"website": "https://dettydecfest.com", "tickets": "https://dettydecfest.com"}'::jsonb, organizer_name = 'Livespot360'
 where slug = 'detty-december-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/marlians-fest-2026-photo.jpg', source_url = 'https://www.arise.tv/after-five-years-naira-marley-announces-return-of-marlians-fest-in-lagos/', curated = true, links = coalesce(links, '{}'::jsonb) || '{"instagram": "nairamarley"}'::jsonb, organizer_name = 'Naira Marley', description = 'Naira Marley brings back Marlians Fest, the first in five years: the last was on 29 December 2021 at Eko Festival City.

When
Saturday 12 December 2026.

Where
Eagles Club Field, Surulere, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'
 where slug = 'marlians-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set venue_name = 'Livespot Entertainment', venue_address = 'Ikate, Lekki, Lagos', description = replace(replace(description, 'Venue: To be announced. Check back here soon.', 'Livespot Entertainment, Ikate, Lekki, Lagos'), 'Where\nTo be announced', 'Where\n' || 'Livespot Entertainment')
 where slug = 'simi-live-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set venue_name = 'Badagry Grammar School', venue_address = 'Badagry, Lagos', description = replace(replace(description, 'Venue: To be announced. Check back here soon.', 'Badagry Grammar School, Badagry, Lagos'), 'Where\nTo be announced', 'Where\n' || 'Badagry Grammar School')
 where slug = 'badagry-to-the-world-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set venue_name = 'Voda Beach Club', venue_address = 'Lagos', description = replace(replace(description, 'Venue: To be announced. Check back here soon.', 'Voda Beach Club, Lagos'), 'Where\nTo be announced', 'Where\n' || 'Voda Beach Club')
 where slug = 'diaspora-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');

notify pgrst, 'reload schema';
