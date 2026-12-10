-- 10 December 2026. Safe to re-run. Learning lists programmes in Nigeria only.
-- • Gates Cambridge (UK) and Erasmus Mundus Journalism (Europe) are taken down (set to draft, not deleted).
-- • Two programmes in Nigeria are added, each checked on its official page on 10 December 2026:
--     NLNG Undergraduate Scholarship Scheme: nlngscholarships.smapply.io/prog/ugss (opens 30 Nov, closes 31 Dec 2026, 11:59pm WAT)
--     SANY Nigeria Sales Management Trainee 2027: careers.sanynigeria.com/graduate-careers/sales-management-trainee-2027 (closes 31 Dec 2026)
--   Logos are the organisers' own (NLNG's scholarship portal, SANY's careers site). Neither publishes a flyer, so the
--   cover is the organiser's logo.

update public.events set status = 'draft'
 where slug in ('gates-cambridge-scholarship-2027', 'mundus-journalism-2027');

with admin as (
  select id from public.profiles where role = 'admin'
  order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (title, slug, description, category, venue_type, venue_name, venue_address, deadline, close_time, image_url, logo,
         organizer_name, apply_label, apply_url, website, source_url) as (values
('NLNG Undergraduate Scholarship', 'nlng-ugss-2027',
 E'Nigeria LNG''s scholarship for first-year students at federal and state universities in Nigeria, for the 2026/2027 session.\n\nWho can apply\n• A Nigerian citizen living in Nigeria\n• A full-time first-year undergraduate in 2026/2027 at a federal or state-owned university in Nigeria\n• At least five O-Level credits in one sitting (WASSCE or NECO), including Mathematics and English\n• At least 200 in the 2026 JAMB UTME\n• Aged 16 to 25 when you apply\n• Not on any other scholarship, bursary or grant\n• Not a spouse, child, ward or direct relation of NLNG staff\n\nWhat to upload\n• A recent passport photo\n• WASSCE or NECO results\n• JAMB UTME result and JAMB admission letter\n• LGA certificate of origin\n• Birth certificate\n\nHow it works\n• Apply online, free of charge. NLNG does not use agents.\n• Shortlisted applicants take an online, proctored selection test.\n• Only shortlisted applicants are contacted.\n\nApply by\nThursday 31 December 2026, 11:59pm.\n\nQuestions\nugss@nlng.com',
 'Scholarship', 'physical', 'Federal and state universities in Nigeria', null, date '2026-12-31', time '23:59',
 '/images/events/nlng-ugss-2027-official.jpg', '/images/organisers/nlng.jpg', 'Nigeria LNG (NLNG)', 'Apply now',
 'https://nlngscholarships.smapply.io/prog/281754/apply/?next=/prog/ugss/', 'https://nlngscholarships.smapply.io/prog/ugss',
 'https://nlngscholarships.smapply.io/prog/ugss'),

('SANY Nigeria Sales Management Trainee 2027', 'sany-sales-trainee-2027',
 E'A fast-track sales management programme at SANY Nigeria, the construction machinery company, for early-career graduates. Full-time and on site, with travel across Nigeria.\n\nWho can apply\n• A bachelor''s degree or HND in Engineering, Business or Marketing (Second Class Upper or Upper Credit preferred)\n• 6 months to 2 years of commercial or technical work after graduating\n• NYSC completed\n• Able to work full-time on site and travel across Nigeria\n\nWhat you get\n• A fast-track path into sales management\n• A competitive salary and performance incentives\n• Mentorship from senior leaders\n\nApply by\nThursday 31 December 2026.',
 'Graduate training', 'physical', 'SANY Nigeria', null, date '2026-12-31', null::time,
 '/images/events/sany-sales-trainee-2027-official.jpg', '/images/organisers/sany.jpg', 'SANY Nigeria', 'Apply now',
 'https://careers.sanynigeria.com/jobs/sales-management-trainee-2027?apply=1',
 'https://careers.sanynigeria.com/graduate-careers/sales-management-trainee-2027',
 'https://careers.sanynigeria.com/graduate-careers/sales-management-trainee-2027')
)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links)
select admin.id, r.title, r.slug, r.description, r.category, r.venue_type, r.venue_name, r.venue_address, r.deadline, r.deadline, r.close_time, r.close_time,
       true, 'NGN', r.image_url, r.logo, 'public', 'published', 'event', r.organizer_name, true, r.source_url,
       jsonb_build_object('apply', jsonb_build_array(jsonb_build_object('label', r.apply_label, 'url', r.apply_url)), 'register', r.apply_url, 'website', r.website)
  from rows r cross join admin
 where not exists (select 1 from public.events e where e.slug = r.slug);

select slug, status, category, start_date, start_time from public.events
 where slug in ('idice-bootcamp-2027', 'mono-fellowship-2027', 'femi-bewaji-scholarship-2027', 'nlng-ugss-2027', 'sany-sales-trainee-2027',
                'gates-cambridge-scholarship-2027', 'mundus-journalism-2027')
 order by status, start_date;
