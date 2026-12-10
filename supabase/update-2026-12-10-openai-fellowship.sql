-- 10 December 2026. Safe to re-run. Learning: OpenAI Foundation Fellowship 2027, checked on the official page
-- (fellowship.sites.openaifoundation.org/apply) on 10 December 2026. Nigeria is one of the placement countries.
-- Closes 6 January 2027, 11:59pm Pacific time = 8:59am on 7 January 2027 in Nigeria.

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links)
select p.id, 'OpenAI Foundation Fellowship 2027', 'openai-foundation-fellowship-2027',
  E'A paid, two-year fellowship for software engineers: join a nonprofit''s technical team as a full-time employee and build AI tools that serve communities. Nigeria is one of the placement countries.\n\nWhat you get\n• A full-time paid role for two years, with salary and benefits set by the host nonprofit\n• A technical mentor from OpenAI\n• OpenAI API credits\n• Webinars, in-person onboarding and convenings with a global cohort\n\nWhat you could build\n• A farm-advice assistant that understands spoken questions and crop photos\n• A voice tool that helps health workers find approved medical guidance\n• A workflow that reads social benefit applications and flags what''s missing\n\nWho can apply\n• Software engineers with at least two years of relevant experience\n• Hands-on experience building with AI, such as RAG, structured outputs and evaluations\n• Clear communication and an interest in the social sector\n• You must already have the right to work in the placement country; hosts do not sponsor visas\n\nApply by\nWednesday 6 January 2027, 11:59pm Pacific time (8:59am on Thursday 7 January in Nigeria).',
  'Fellowship', 'physical', 'Host nonprofits', 'Nigeria', date '2027-01-07', date '2027-01-07', time '08:59', null::time,
  true, 'NGN', '/images/events/openai-foundation-fellowship-2027-official.jpg', '/images/organisers/openai-foundation.jpg', 'public', 'published', 'event',
  'OpenAI Foundation', true, 'https://fellowship.sites.openaifoundation.org/apply',
  jsonb_build_object('apply', jsonb_build_array(jsonb_build_object('label', 'Apply now', 'url', 'https://fellowship.sites.openaifoundation.org/apply')),
                     'register', 'https://fellowship.sites.openaifoundation.org/apply', 'website', 'https://fellowship.sites.openaifoundation.org/')
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'openai-foundation-fellowship-2027');

select slug, category, start_date, start_time, status from public.events where slug = 'openai-foundation-fellowship-2027';
