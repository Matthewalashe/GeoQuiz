-- ═══════════════════════════════════════════════════════════════
-- Security fixes from the 6 November 2026 review. Safe to re-run. Run after the earlier updates.
--  1. Coins: awards made from the app count toward one daily cap (5,000, like wallet_reward), so a
--     signed-in person can't call award_coins in a loop. Community-question rewards come only from
--     the server (a moderator's approval), and the daily challenge pays once a day.
--  2. Conversations: you can add people only to a conversation you're in, or to a brand-new one
--     with nobody in it yet (how a chat starts). Before, anyone could add themselves to any
--     conversation and read it, or add others to it.
--  3. Notifications: one person can still notify another (challenges, likes), but the link must
--     stay inside Wanda, so nobody can push a phishing link to someone's phone.
--  4. Site settings (cms_config) and game cards (cms_game_cards): the "anyone can write" rules are
--     removed; Wanda staff can still edit them.
-- ═══════════════════════════════════════════════════════════════

-- staff check used below (the same one analytics uses; repeated so this file stands alone)
create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

-- ── 1. Coins ──
create or replace function public.award_coins(p_user_id uuid, p_source text, p_game_type text default null, p_level integer default null, p_desc text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_today integer;
begin
  perform assert_wallet_owner(p_user_id);
  if coalesce(auth.role(), '') <> 'service_role' then
    -- rewards a person can't give themselves from the app
    if p_source in ('community_question') then
      return jsonb_build_object('awarded', false, 'reason', 'server_only');
    end if;
    if p_source = 'daily_challenge' and exists (
      select 1 from coin_transactions where user_id = p_user_id and source = 'daily_challenge' and created_at >= date_trunc('day', now())
    ) then
      return jsonb_build_object('awarded', false, 'reason', 'already_awarded_today');
    end if;
    -- one daily cap for everything earned from the app (games, shares, streaks)
    select coalesce(sum(amount), 0) into v_today from coin_transactions
     where user_id = p_user_id and type = 'earned' and created_at >= date_trunc('day', now());
    if v_today >= 5000 then
      return jsonb_build_object('awarded', false, 'reason', 'daily_cap');
    end if;
  end if;
  return award_coins_unchecked(p_user_id, p_source, p_game_type, p_level, p_desc);
end;
$$;

-- ── 2. Conversations ──
-- (security definer helpers, so the rule doesn't read its own table under RLS and loop)
create or replace function public.conversation_has_members(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_participants where conversation_id = p_conv)
$$;
create or replace function public.is_conversation_member(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_participants where conversation_id = p_conv and user_id = auth.uid())
$$;
drop policy if exists "cp_insert" on public.conversation_participants;
drop policy if exists "cp_insert_member_or_new" on public.conversation_participants;
create policy "cp_insert_member_or_new" on public.conversation_participants for insert to authenticated
  with check (
    public.is_conversation_member(conversation_id)
    or not public.conversation_has_members(conversation_id)
  );

-- ── 3. Notifications ──
drop policy if exists "System can insert notifications" on public.notifications;
drop policy if exists "System insert notifications" on public.notifications;
drop policy if exists "notifications_insert_safe" on public.notifications;
create policy "notifications_insert_safe" on public.notifications for insert to authenticated
  with check (
    user_id = auth.uid()
    or public.analytics_is_admin()
    or (coalesce(link, '') = '' or (link like '/%' and link not like '//%' and link not like '/\%'))
  );

-- ── 4. Site settings and game cards ──
-- (the old rule also let everyone read them; reading stays open, writing is staff only)
drop policy if exists "Admin can manage cms_config" on public.cms_config;
drop policy if exists "cms_config_public_read" on public.cms_config;
create policy "cms_config_public_read" on public.cms_config for select using (true);
drop policy if exists "staff_write_cms_config" on public.cms_config;
create policy "staff_write_cms_config" on public.cms_config for all to authenticated
  using (public.analytics_is_admin()) with check (public.analytics_is_admin());

drop policy if exists "Admin write cms_game_cards" on public.cms_game_cards;
drop policy if exists "cms_game_cards_public_read" on public.cms_game_cards;
create policy "cms_game_cards_public_read" on public.cms_game_cards for select using (true);
drop policy if exists "staff_write_cms_game_cards" on public.cms_game_cards;
create policy "staff_write_cms_game_cards" on public.cms_game_cards for all to authenticated
  using (public.analytics_is_admin()) with check (public.analytics_is_admin());
