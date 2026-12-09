-- 9 December 2026 (second learning update). Safe to re-run. The five programmes now open on their own Learning
-- pages (/learn/<slug>), not as events. This gives each one:
--   • the application form itself (not the organiser's landing page), checked on 9 December 2026
--   • the organiser's official logo, and the organiser's own flyer or banner (no stock photos)
-- iDICE has two forms, one per region (from idice.ncegii.org/js/config.js); its window closes 10 Jan, 11:59pm WAT.
-- Mundus Journalism has no public form link: you create an Aarhus University account and the form is emailed to you,
-- so the button opens that first step and the page says so.

update public.events set
  links = jsonb_build_object(
    'apply', jsonb_build_array(
      jsonb_build_object('label', 'Apply: South East', 'url', 'https://ee-eu.kobotoolbox.org/single/aEIfcCyw'),
      jsonb_build_object('label', 'Apply: North East', 'url', 'https://ee-eu.kobotoolbox.org/single/YTPAyhYJ')),
    'register', 'https://ee-eu.kobotoolbox.org/single/aEIfcCyw',
    'website', 'https://idice.ncegii.org/'),
  start_time = '23:59', end_time = '23:59',
  organizer_logo_url = '/images/organisers/idice.jpg',
  image_url = '/images/events/idice-bootcamp-2027-official.jpg'
where slug = 'idice-bootcamp-2027';

update public.events set
  links = jsonb_build_object(
    'apply', jsonb_build_array(jsonb_build_object('label', 'Apply now', 'url', 'https://mono9eu.breezy.hr/p/8ff8efafcf26-2027-mono-fellowship-programme/apply')),
    'register', 'https://mono9eu.breezy.hr/p/8ff8efafcf26-2027-mono-fellowship-programme/apply',
    'website', 'https://mono.co/fellowship'),
  organizer_logo_url = '/images/organisers/mono.jpg',
  image_url = '/images/events/mono-fellowship-2027-official.jpg',
  source_url = 'https://mono9eu.breezy.hr/p/8ff8efafcf26-2027-mono-fellowship-programme'
where slug = 'mono-fellowship-2027';

update public.events set
  links = jsonb_build_object(
    'apply', jsonb_build_array(jsonb_build_object('label', 'Apply now', 'url', 'https://femibewajifoundation.org/apply')),
    'register', 'https://femibewajifoundation.org/apply',
    'website', 'https://femibewajifoundation.org/programs/undergraduate'),
  organizer_logo_url = '/images/organisers/femi-bewaji-foundation.jpg',
  image_url = '/images/events/femi-bewaji-scholarship-2027-official.jpg'
where slug = 'femi-bewaji-scholarship-2027';

update public.events set
  links = jsonb_build_object(
    'apply', jsonb_build_array(jsonb_build_object('label', 'Apply on the Cambridge portal', 'url', 'https://apply.postgraduate.study.cam.ac.uk/applicant/login')),
    'register', 'https://apply.postgraduate.study.cam.ac.uk/applicant/login',
    'website', 'https://www.gatescambridge.org/apply/how-to-apply/'),
  organizer_logo_url = '/images/organisers/gates-cambridge.jpg',
  image_url = '/images/events/gates-cambridge-scholarship-2027-official.jpg'
where slug = 'gates-cambridge-scholarship-2027';

update public.events set
  title = 'Erasmus Mundus Master''s in Journalism, Media and Globalisation',
  links = jsonb_build_object(
    'apply', jsonb_build_array(jsonb_build_object('label', 'Start: create your account', 'url', 'https://adgang.au.dk/en/create-account/?context=ErasmusMundusJournalism')),
    'register', 'https://adgang.au.dk/en/create-account/?context=ErasmusMundusJournalism',
    'website', 'https://www.mundusjournalism.com/admissions/application-process'),
  organizer_logo_url = '/images/organisers/mundus-journalism.jpg',
  image_url = '/images/events/mundus-journalism-2027-official.jpg',
  source_url = 'https://www.mundusjournalism.com/admissions/application-process',
  description = case when description like '%How to apply%' then description else description || E'\n\nHow to apply\n• Create your Aarhus University account (the button on this page).\n• The link to your application form is emailed to you.\n• Fill it in and submit by 10 January, 1pm. IT support is available until 8 January, noon.' end
where slug = 'mundus-journalism-2027';

-- programmes aren't something you go to with friends: close any link-up made on one while they showed as events
update public.linkups set status = 'cancelled'
 where target_kind = 'event' and status = 'open'
   and target_ref in (select slug from public.events
                       where lower(coalesce(category, '')) ~ 'bootcamp|graduate|trainee|scholarship|internship|fellowship|masterclass|course|academy|bursary');

select slug, title, organizer_logo_url, image_url, links->'apply' as apply from public.events
 where slug in ('idice-bootcamp-2027', 'mono-fellowship-2027', 'femi-bewaji-scholarship-2027', 'gates-cambridge-scholarship-2027', 'mundus-journalism-2027')
 order by start_date;
