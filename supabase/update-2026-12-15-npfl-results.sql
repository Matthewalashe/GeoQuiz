-- NPFL 2026/27 results, 18 Nov to 14 Dec (source: livescores.com, Lagos time). 43 matches.
-- Sets the score and full time; where a match was played on another day, moves it to that day (same kick-off time).
-- Only touches matches still marked scheduled, so it is safe to run more than once.

update public.sport_fixtures f set
  home_score = r.h, away_score = r.a, status = 'ft',
  kickoff = ((r.day::date + (f.kickoff at time zone 'Africa/Lagos')::time) at time zone 'Africa/Lagos'),
  updated_at = now()
from (values
  ('npfl-2026-27-ranchers-bees-v-doma-united', '2026-11-18', 2, 1),
  ('npfl-2026-27-ranchers-bees-v-plateau-united', '2026-11-21', 1, 1),
  ('npfl-2026-27-rivers-united-v-niger-tornadoes', '2026-11-22', 6, 0),
  ('npfl-2026-27-ikorodu-city-v-kano-pillars', '2026-11-21', 0, 1),
  ('npfl-2026-27-abia-warriors-v-enyimba', '2026-11-22', 0, 0),
  ('npfl-2026-27-barau-v-inter-lagos', '2026-11-22', 5, 0),
  ('npfl-2026-27-bendel-insurance-v-doma-united', '2026-11-21', 0, 1),
  ('npfl-2026-27-enugu-rangers-v-shooting-stars', '2026-11-22', 2, 0),
  ('npfl-2026-27-kun-khalifat-v-katsina-united', '2026-11-22', 2, 0),
  ('npfl-2026-27-nasarawa-united-v-warri-wolves', '2026-11-22', 2, 0),
  ('npfl-2026-27-sporting-lagos-v-kwara-united', '2026-11-21', 1, 1),
  ('npfl-2026-27-sporting-lagos-v-enugu-rangers', '2026-12-09', 0, 0),
  ('npfl-2026-27-doma-united-v-enugu-rangers', '2026-11-28', 1, 0),
  ('npfl-2026-27-enyimba-v-barau', '2026-11-29', 1, 1),
  ('npfl-2026-27-kano-pillars-v-abia-warriors', '2026-11-29', 0, 0),
  ('npfl-2026-27-katsina-united-v-ranchers-bees', '2026-11-29', 2, 1),
  ('npfl-2026-27-nasarawa-united-v-sporting-lagos', '2026-11-29', 3, 3),
  ('npfl-2026-27-niger-tornadoes-v-kwara-united', '2026-11-29', 1, 1),
  ('npfl-2026-27-plateau-united-v-ikorodu-city', '2026-11-28', 1, 2),
  ('npfl-2026-27-shooting-stars-v-rivers-united', '2026-11-27', 1, 1),
  ('npfl-2026-27-warri-wolves-v-kun-khalifat', '2026-11-29', 0, 2),
  ('npfl-2026-27-inter-lagos-v-bendel-insurance', '2026-11-29', 1, 3),
  ('npfl-2026-27-sporting-lagos-v-rivers-united', '2026-12-02', 0, 1),
  ('npfl-2026-27-sporting-lagos-v-niger-tornadoes', '2026-12-05', 0, 1),
  ('npfl-2026-27-abia-warriors-v-plateau-united', '2026-12-06', 4, 2),
  ('npfl-2026-27-barau-v-kano-pillars', '2026-12-06', 0, 1),
  ('npfl-2026-27-bendel-insurance-v-enyimba', '2026-12-06', 1, 0),
  ('npfl-2026-27-enugu-rangers-v-inter-lagos', '2026-12-05', 2, 1),
  ('npfl-2026-27-kun-khalifat-v-nasarawa-united', '2026-12-04', 0, 0),
  ('npfl-2026-27-kwara-united-v-shooting-stars', '2026-12-06', 0, 0),
  ('npfl-2026-27-ranchers-bees-v-warri-wolves', '2026-12-06', 2, 1),
  ('npfl-2026-27-rivers-united-v-doma-united', '2026-12-08', 2, 1),
  ('npfl-2026-27-ikorodu-city-v-katsina-united', '2026-12-06', 2, 1),
  ('npfl-2026-27-doma-united-v-kwara-united', '2026-12-13', 1, 1),
  ('npfl-2026-27-enyimba-v-enugu-rangers', '2026-12-13', 0, 2),
  ('npfl-2026-27-kano-pillars-v-bendel-insurance', '2026-12-13', 0, 0),
  ('npfl-2026-27-katsina-united-v-abia-warriors', '2026-12-13', 2, 0),
  ('npfl-2026-27-kun-khalifat-v-sporting-lagos', '2026-12-13', 3, 2),
  ('npfl-2026-27-nasarawa-united-v-ranchers-bees', '2026-12-13', 5, 1),
  ('npfl-2026-27-plateau-united-v-barau', '2026-12-13', 1, 2),
  ('npfl-2026-27-shooting-stars-v-niger-tornadoes', '2026-12-14', 1, 0),
  ('npfl-2026-27-warri-wolves-v-ikorodu-city', '2026-12-13', 4, 2),
  ('npfl-2026-27-inter-lagos-v-rivers-united', '2026-12-14', 2, 3)
) as r(id, day, h, a)
where f.id = r.id and f.status = 'scheduled';
