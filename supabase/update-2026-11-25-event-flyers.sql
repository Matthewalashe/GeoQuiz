-- 25 November 2026. Safe to re-run. Official flyers and photos for Wanda-listed events, in place of the type posters.

-- ÀLÓ: Official Dec 13 2026 ÀLÓ: Once Upon a Song banner (afrovibes.africa / jaiyetracker.com)
update public.events set image_url = '/images/events/alo-once-upon-a-song-2026-official.jpg' where slug = 'alo-once-upon-a-song-2026';
-- Flytime Fest: Official Flytime Fest 2026 Day 1 key art (cene.xyz / flytimefest.com)
update public.events set image_url = '/images/events/flytime-fest-2026-official.jpg' where slug = 'flytime-fest-2026';
-- AfroJazz Fest: Official Dec 23 2026 AfroJazz Fest: To the Roots poster (afrojazzfest.org)
update public.events set image_url = '/images/events/afrojazz-fest-2026-official.jpg' where slug = 'afrojazz-fest-2026';
-- ITORO!: Official Dec 2026-Jan 2027 ITORO! The Musical poster (tickets.terrakulture.com)
update public.events set image_url = '/images/events/itoro-the-musical-official.jpg' where slug = 'itoro-the-musical';
-- Laolu Gbenjo Gratitude Concert: Official Dec 28 2026 Gratitude Concert 2026 artwork (thedettyapp.com / laolugbenjo.com)
update public.events set image_url = '/images/events/laolu-gbenjo-gratitude-concert-2026-official.jpg' where slug = 'laolu-gbenjo-gratitude-concert-2026';
-- Calabar Carnival: Official Carnival Calabar parade dancers photography (carnival.crossriverstate.gov.ng)
update public.events set image_url = '/images/events/calabar-carnival-2026-official.jpg' where slug = 'calabar-carnival-2026';
-- Lagos Tech Fest: Official Lagos Tech Fest mainstage panel & audience (tech.eventhive.ng)
update public.events set image_url = '/images/events/lagos-tech-fest-2027-official.jpg' where slug = 'lagos-tech-fest-2027';
-- Tech Revolution Africa: Official Tech Revolution Africa live keynote stage (techrevolutionafrica.org)
update public.events set image_url = '/images/events/tech-revolution-africa-2027-official.jpg' where slug = 'tech-revolution-africa-2027';
-- Lagos Biennial: Official 5th Edition Lagos Biennial Nov-Dec 2026 Eko Atlantic banner (biennialfoundation.org)
update public.events set image_url = '/images/events/lagos-biennial-2026-official.jpg' where slug = 'lagos-biennial-2026';
-- Future Fest: Official Dec 18 2026 Future Fest YBNL Reunion Oasis Ground key art (ourjolly.com)
update public.events set image_url = '/images/events/ybnl-the-reunion-2026-official.jpg' where slug = 'ybnl-the-reunion-2026';

notify pgrst, 'reload schema';
