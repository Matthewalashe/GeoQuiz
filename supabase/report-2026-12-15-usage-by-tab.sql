-- Usage by tab, last 30 days. READ ONLY: it changes nothing and returns counts only (no ids, names or places).
-- Run in the Supabase SQL editor and paste the three result tables back.

with ev as (
  select
    case split_part(coalesce(path, '/'), '/', 2)
      when '' then 'Home'
      when 'explore' then 'Explore' when 'getaways' then 'Explore' when 'getaway' then 'Explore'
      when 'experiences' then 'Explore' when 'guide' then 'Explore' when 'map' then 'Explore' when 'discovery' then 'Explore'
      when 'pass' then 'Events' when 'e' then 'Events' when 'flyer' then 'Events' when 'linkup' then 'Events'
      when 'movies' then 'Films'
      when 'sports' then 'Sports'
      when 'learn' then 'Learning'
      when 'market' then 'Market' when 'business' then 'Market' when 'brand' then 'Market' when 'book' then 'Market'
      when 'list-your-business' then 'Market'
      when 'play' then 'Games' when 'game' then 'Games' when 'quiz' then 'Games' when 'results' then 'Games'
      when 'trivia' then 'Games' when 'pindrop' then 'Games' when 'pinpoint' then 'Games' when 'postcards' then 'Games'
      when 'leaderboard' then 'Games' when 'challenge' then 'Games' when 'journey' then 'Games'
      when 'world' then '3D world'
      when 'updates' then 'Updates'
      when 'handymen' then 'Artisans'
      when 'messages' then 'Messages'
      when 'trips' then 'Trips' when 'trip' then 'Trips'
      when 'search' then 'Search'
      else 'Account and other'
    end as tab,
    event, device_id, session_id, duration_ms, at
  from public.analytics_events
  where at > now() - interval '30 days'
    and event in ('page_view', 'page_time')
),
all_devices as (select count(distinct device_id)::numeric as n from ev)

-- 1. Per tab: how many people, how often, how long
select
  tab,
  count(distinct device_id)                                                    as people,
  round(100 * count(distinct device_id) / nullif((select n from all_devices), 0), 1) as pct_of_all_people,
  count(*) filter (where event = 'page_view')                                  as page_views,
  round(sum(duration_ms) filter (where event = 'page_time') / 60000.0)         as total_minutes,
  round((sum(duration_ms) filter (where event = 'page_time') / 60000.0) / nullif(count(distinct device_id), 0), 1) as minutes_per_person,
  count(distinct device_id) filter (where at > now() - interval '7 days')      as people_last_7_days
from ev
group by tab
order by people desc;

-- 2. Per tab: people who came back (used it on 2 or more different days)
with ev as (
  select
    case split_part(coalesce(path, '/'), '/', 2)
      when '' then 'Home'
      when 'explore' then 'Explore' when 'getaways' then 'Explore' when 'getaway' then 'Explore'
      when 'experiences' then 'Explore' when 'guide' then 'Explore' when 'map' then 'Explore' when 'discovery' then 'Explore'
      when 'pass' then 'Events' when 'e' then 'Events' when 'flyer' then 'Events' when 'linkup' then 'Events'
      when 'movies' then 'Films' when 'sports' then 'Sports' when 'learn' then 'Learning'
      when 'market' then 'Market' when 'business' then 'Market' when 'brand' then 'Market' when 'book' then 'Market'
      when 'list-your-business' then 'Market'
      when 'play' then 'Games' when 'game' then 'Games' when 'quiz' then 'Games' when 'results' then 'Games'
      when 'trivia' then 'Games' when 'pindrop' then 'Games' when 'pinpoint' then 'Games' when 'postcards' then 'Games'
      when 'leaderboard' then 'Games' when 'challenge' then 'Games' when 'journey' then 'Games'
      when 'world' then '3D world' when 'updates' then 'Updates' when 'handymen' then 'Artisans'
      when 'messages' then 'Messages' when 'trips' then 'Trips' when 'trip' then 'Trips' when 'search' then 'Search'
      else 'Account and other'
    end as tab,
    device_id, (at at time zone 'Africa/Lagos')::date as day
  from public.analytics_events
  where at > now() - interval '30 days' and event = 'page_view'
),
per as (select tab, device_id, count(distinct day) as days from ev group by tab, device_id)
select tab,
  count(*)                              as people,
  count(*) filter (where days >= 2)     as came_back,
  round(100.0 * count(*) filter (where days >= 2) / nullif(count(*), 0), 1) as pct_came_back
from per group by tab order by people desc;

-- 3. Totals for context: everyone, installs, and the 25 most used features
select 'people (30 days)' as what, count(distinct device_id)::text as value from public.analytics_events where at > now() - interval '30 days'
union all
select 'signed-in people (30 days)', count(distinct user_id)::text from public.analytics_events where at > now() - interval '30 days' and user_id is not null
union all
select 'installed app users (30 days)', count(distinct device_id)::text from public.analytics_events where at > now() - interval '30 days' and standalone
union all
select * from (
  select 'feature: ' || feature, count(*)::text
  from public.analytics_events
  where at > now() - interval '30 days' and event = 'feature' and feature is not null
  group by feature order by count(*) desc limit 25
) f;
