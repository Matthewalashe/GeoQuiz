-- 9 December 2026. Safe to re-run. The first listings under Events > Learning & scholarships: a bootcamp, a fellowship
-- and three scholarships open now, each listed on its closing date (the page says "Apply by" and "Closes in").
-- Every detail is from the organiser's own page, checked on 9 December 2026:
--   idice.ncegii.org (iDICE), mono.co/fellowship (Mono; closing date from MSME Africa, 30 Nov 2026),
--   femibewajifoundation.org/programs/undergraduate, gatescambridge.org/apply/timeline, mundusjournalism.com
-- Photos: iDICE and Femi Bewaji Foundation share images; King's College Chapel from the river by Martinvl and the
-- Aarhus University Aula in snow by Ciara Ní Riain (both CC BY-SA 4.0, Wikimedia Commons); Lagos Civic Centre.

insert into public.event_categories (name) values ('Bootcamp'), ('Graduate training'), ('Scholarship'), ('Fellowship') on conflict (name) do nothing;

with admin as (
  select id from public.profiles where role = 'admin'
  order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (title, slug, description, category, venue_type, venue_name, venue_address, deadline, close_time, image_url, organizer_name, apply_url, website, source_url) as (values
('iDICE Digital and Creative Skills Bootcamp', 'idice-bootcamp-2027',
 E'Free online training in digital, creative and business skills for young people in the South East and North East. Courses run 2 to 3 months, built around work, study or caregiving.\n\nTracks\n• Digital: data analysis, digital marketing, product management, software development, cybersecurity\n• Creative: graphic design, fashion illustration and design, animation, cinematography\n• Founders: a pre-incubation programme for business owners and early-stage founders\n\nWho can apply\n• Ages 18 to 35\n• You live or school in Abia, Anambra, Ebonyi, Enugu or Imo (South East), or Adamawa, Bauchi, Borno, Gombe, Taraba or Yobe (North East)\n• A working device and internet access\nWomen and persons with disabilities are strongly encouraged to apply.\n\nWhat you get\n• Mentors and industry experts\n• A chance to be matched to a well-paying job\n• Support to start and grow your business\n• A certificate when you finish\n\nApply by\nSunday 10 January 2027 for Cohort 1. Cohort 2 applications run from 1 February to 4 April 2027.\n\nCost\nFree.',
 'Bootcamp', 'virtual', 'Online', null, date '2027-01-10', null::time, '/images/events/idice-bootcamp-2027-official.jpg',
 'iDICE, with the Bank of Industry and Tech4Dev', 'https://idice.ncegii.org/#apply', 'https://idice.ncegii.org/', 'https://idice.ncegii.org/'),

('Mono Fellowship 2027', 'mono-fellowship-2027',
 E'Six months at Mono in Lagos for people early in their careers: real projects, structured learning and mentorship from experienced teammates, with a monthly stipend.\n\nTwo paths\n• Technical, for product and engineering skills\n• Non-technical, for business, communication and storytelling skills\n\nWho can apply\n• Early in your career, with relevant skills, training or practical experience\n• No university degree required\n• Able to work onsite in Lagos\n\nWhat you get\n• A monthly stipend for all six months\n• Ownership of real work\n• A chance at a full-time role at Mono\n\nApply by\nWednesday 30 December 2026.\n\nCost\nFree to apply.',
 'Fellowship', 'physical', 'Lagos', 'Onsite at Mono', date '2026-12-30', null::time, '/images/home/lagos-civic-centre.jpg',
 'Mono', 'https://mono9eu.breezy.hr/p/8ff8efafcf26-mono-fellowship-programme', 'https://mono.co/fellowship',
 'https://msmeafricaonline.com/mono-opens-2027-fellowship-for-young-nigerians-no-university-degree-required-monthly-stipend-available/'),

('Femi Bewaji Foundation Undergraduate Scholarship', 'femi-bewaji-scholarship-2027',
 E'Up to ₦350,000 a year for two academic sessions, paid straight to your public university for tuition and compulsory levies. Twelve scholarships in the first cohort, with internship access at Fembol Group.\n\nWho can apply\n• A Nigerian citizen living in Nigeria\n• Aged 15 to 24\n• Already an undergraduate at a public university in Nigeria (fresh students do not qualify)\n• A CGPA of at least 3.0 out of 4.0\n• Household income under ₦3 million a year\n• Not on another scholarship for the same costs\n\nHow they choose\nApplications are scored on results, need and documents. The top applicants are interviewed online.\n\nApply by\nFriday 8 January 2027.\n\nCost\nFree to apply.',
 'Scholarship', 'physical', 'Public universities in Nigeria', null, date '2027-01-08', null::time, '/images/events/femi-bewaji-scholarship-2027-official.jpg',
 'Femi Bewaji Foundation', 'https://femibewajifoundation.org/apply', 'https://femibewajifoundation.org/programs/undergraduate', 'https://femibewajifoundation.org/programs/undergraduate'),

('Gates Cambridge Scholarship', 'gates-cambridge-scholarship-2027',
 E'A full-cost scholarship for a postgraduate degree at the University of Cambridge, for applicants from outside the UK, Nigerians included. You apply for the scholarship in your Cambridge course application.\n\nApply by\nYour course funding deadline. For most courses it is Wednesday 6 January 2027, 11:59pm UK time (12:59am on 7 January in Nigeria). Some courses closed on 8 December 2026, so check yours in the University Course Directory.\n\nTip\nSubmit a few days early, and make sure both referees send their references by the deadline.\n\nCost\nFree to apply for the scholarship.',
 'Scholarship', 'physical', 'University of Cambridge', 'Cambridge, United Kingdom', date '2027-01-06', null::time, '/images/events/gates-cambridge-scholarship-2027-photo.jpg',
 'Gates Cambridge Trust', 'https://www.gatescambridge.org/apply/how-to-apply/', 'https://www.gatescambridge.org/', 'https://www.gatescambridge.org/apply/timeline/'),

('Erasmus Mundus Journalism Master''s', 'mundus-journalism-2027',
 E'A two-year master''s in journalism taught across Aarhus, Amsterdam, London, Munich and Prague, with 10 to 15 Erasmus Mundus scholarships each intake. This call is for the 2027 to 2029 programme.\n\nApply by\nSunday 10 January 2027, 1pm Central European Time (1pm in Nigeria).\n\nCost\nFree to apply.',
 'Scholarship', 'physical', 'Aarhus, Amsterdam, London, Munich and Prague', 'Europe', date '2027-01-10', time '13:00', '/images/events/mundus-journalism-2027-photo.jpg',
 'Mundus Journalism consortium', 'https://www.mundusjournalism.com/', 'https://www.mundusjournalism.com/', 'https://www.mundusjournalism.com/')
)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, currency, image_url, visibility, status, kind, organizer_name, curated, source_url, links)
select admin.id, r.title, r.slug, r.description, r.category, r.venue_type, r.venue_name, r.venue_address, r.deadline, r.deadline, r.close_time, r.close_time,
       true, 'NGN', r.image_url, 'public', 'published', 'event', r.organizer_name, true, r.source_url,
       jsonb_build_object('register', r.apply_url, 'website', r.website)
  from rows r cross join admin
 where not exists (select 1 from public.events e where e.slug = r.slug);

select slug, category, start_date, start_time from public.events
 where slug in ('idice-bootcamp-2027', 'mono-fellowship-2027', 'femi-bewaji-scholarship-2027', 'gates-cambridge-scholarship-2027', 'mundus-journalism-2027')
 order by start_date;
