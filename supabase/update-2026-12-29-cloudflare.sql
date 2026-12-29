-- 29 December 2026. Safe to re-run. Wanda moved from Vercel to Cloudflare: phone alerts and emails are sent from there now.
-- The same four functions as before, only the address they call has changed.

create or replace function public.push_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.pushed_at is null and exists (select 1 from push_subscriptions where user_id = new.user_id) then
    perform net.http_post(
      url := 'https://wanda.donghinny91.workers.dev/api/notify',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json", "User-Agent": "WandaPush/1.0"}'::jsonb,
      timeout_milliseconds := 8000);
  end if;
  return new;
exception when others then return new;
end $$;

create or replace function public.push_sweep() returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare r record; n integer := 0;
begin
  for r in select n2.id from notifications n2
            where n2.pushed_at is null and n2.created_at > now() - interval '12 minutes' and n2.created_at < now() - interval '40 seconds'
              and exists (select 1 from push_subscriptions s where s.user_id = n2.user_id)
            order by n2.created_at limit 100 loop
    perform net.http_post(url := 'https://wanda.donghinny91.workers.dev/api/notify', body := jsonb_build_object('id', r.id),
      headers := '{"Content-Type": "application/json", "User-Agent": "WandaPush/1.0"}'::jsonb, timeout_milliseconds := 8000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.push_sweep() from public, anon, authenticated;

create or replace function public.email_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://wanda.donghinny91.workers.dev/api/send-email',
    body := jsonb_build_object('type', 'notification', 'id', new.id),
    headers := '{"Content-Type": "application/json", "User-Agent": "WandaMail/1.0"}'::jsonb,
    timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;

create or replace function public.email_guest_reminder() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://wanda.donghinny91.workers.dev/api/send-email',
    body := jsonb_build_object('type', 'guest-reminder', 'rsvp', new.rsvp_id, 'kind', new.kind),
    headers := '{"Content-Type": "application/json", "User-Agent": "WandaMail/1.0"}'::jsonb,
    timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;
