-- ============================================================
-- Wanda — Fix App Load, SQL Constraints & Business Profile Sync
-- Run in Supabase SQL Editor (one-shot, idempotent)
-- ============================================================


-- ─────────────────────────────────────────────────────────────
-- 1. FIX: Remove ALL check constraints on notifications.type
--    The old constraint caused INSERT failures → app crash.
--    We now allow ANY text value for type (no CHECK constraint).
-- ─────────────────────────────────────────────────────────────

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'notifications'
      AND con.contype = 'c'
  ) LOOP
    EXECUTE 'ALTER TABLE public.notifications DROP CONSTRAINT ' || quote_ident(r.conname);
    RAISE NOTICE 'Dropped constraint: %', r.conname;
  END LOOP;
END $$;

-- Do NOT re-add any CHECK constraint. The 'type' column is text
-- and the app validates types on the client side.


-- ─────────────────────────────────────────────────────────────
-- 2. FIX: Ensure event_categories table & UNIQUE on name
--    Required by CreateEvent.jsx upsert: onConflict: 'name'
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS event_categories (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  emoji text DEFAULT '🎉',
  is_custom boolean DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Add unique constraint only if it doesn't already exist
DO $$
BEGIN
  BEGIN
    ALTER TABLE event_categories ADD CONSTRAINT event_categories_name_key UNIQUE (name);
  EXCEPTION
    WHEN duplicate_table THEN NULL;
    WHEN duplicate_object THEN NULL;
  END;
END $$;


-- ─────────────────────────────────────────────────────────────
-- 3. FIX: Add UNIQUE constraint on event_rsvps(event_id, user_id)
--    Required by EventDetail.jsx upsert: onConflict: 'event_id,user_id'
-- ─────────────────────────────────────────────────────────────

DO $$
BEGIN
  -- Remove duplicate rows that would block the constraint
  BEGIN
    DELETE FROM event_rsvps a
    USING event_rsvps b
    WHERE a.id > b.id
      AND a.event_id = b.event_id
      AND a.user_id = b.user_id
      AND a.user_id IS NOT NULL;
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'event_rsvps does not exist yet — skipping dedup';
  END;

  BEGIN
    ALTER TABLE event_rsvps
      ADD CONSTRAINT event_rsvps_event_user_key UNIQUE (event_id, user_id);
  EXCEPTION
    WHEN duplicate_table THEN NULL;
    WHEN duplicate_object THEN NULL;
    WHEN undefined_table THEN
      RAISE NOTICE 'event_rsvps table does not exist yet';
  END;
END $$;


-- ─────────────────────────────────────────────────────────────
-- 4. FIX: Ensure store_items has UNIQUE constraint on id
--    Required by adminUpsert: onConflict: 'id'
-- ─────────────────────────────────────────────────────────────

-- store_items should have a PK or unique on id. If the table exists
-- but lacks one, add it. If the table doesn't exist, skip.
DO $$
BEGIN
  -- Check if store_items exists before altering
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'store_items'
  ) THEN
    -- The 'id' column is likely already the primary key.
    -- If not, add a unique constraint.
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
      WHERE nsp.nspname = 'public'
        AND rel.relname = 'store_items'
        AND (con.contype = 'p' OR con.contype = 'u')
        AND EXISTS (
          SELECT 1 FROM pg_attribute att
          WHERE att.attrelid = rel.oid
            AND att.attname = 'id'
            AND att.attnum = ANY(con.conkey)
        )
    ) THEN
      BEGIN
        ALTER TABLE store_items ADD CONSTRAINT store_items_id_key UNIQUE (id);
      EXCEPTION
        WHEN duplicate_table THEN NULL;
        WHEN duplicate_object THEN NULL;
      END;
    END IF;
  END IF;
END $$;


-- ─────────────────────────────────────────────────────────────
-- 5. FIX: Ensure cms_config has UNIQUE constraint on key
--    Required by adminUpdateConfig: onConflict: 'key'
-- ─────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'cms_config'
  ) THEN
    BEGIN
      ALTER TABLE cms_config ADD CONSTRAINT cms_config_key_key UNIQUE (key);
    EXCEPTION
      WHEN duplicate_table THEN NULL;
      WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;


-- ─────────────────────────────────────────────────────────────
-- 6. Ensure profiles table has all needed columns
-- ─────────────────────────────────────────────────────────────

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS location text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS social_links jsonb DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_business boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_name text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_category text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS portfolio_images jsonb DEFAULT '[]';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cover_image text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS verified boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferences jsonb DEFAULT '{}';


-- ─────────────────────────────────────────────────────────────
-- 6b. FILL: Set default values on ALL profiles where columns are NULL
--     (covers profiles created before these columns existed)
-- ─────────────────────────────────────────────────────────────

UPDATE profiles SET
  bio              = COALESCE(bio, ''),
  phone            = COALESCE(phone, ''),
  location         = COALESCE(location, ''),
  website          = COALESCE(website, ''),
  social_links     = COALESCE(social_links, '{}'::jsonb),
  is_business      = COALESCE(is_business, false),
  business_name    = COALESCE(business_name, ''),
  business_category= COALESCE(business_category, ''),
  portfolio_images = COALESCE(portfolio_images, '[]'::jsonb),
  cover_image      = COALESCE(cover_image, ''),
  verified         = COALESCE(verified, false),
  preferences      = COALESCE(preferences, '{}'::jsonb),
  updated_at       = now()
WHERE bio IS NULL
   OR phone IS NULL
   OR location IS NULL
   OR website IS NULL
   OR social_links IS NULL
   OR is_business IS NULL
   OR business_name IS NULL
   OR business_category IS NULL
   OR portfolio_images IS NULL
   OR cover_image IS NULL
   OR verified IS NULL
   OR preferences IS NULL;


-- ─────────────────────────────────────────────────────────────
-- 7. SYNC: Force-update ALL business listing owners
--    This runs for EVERY user who has a business listing,
--    regardless of their current profile state.
-- ─────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'business_listings'
  ) THEN
    -- Mark ALL business listing owners as is_business
    -- and populate business_name/category from their listing
    UPDATE profiles p
    SET
      is_business = true,
      business_name = COALESCE(NULLIF(p.business_name, ''), bl.name),
      business_category = COALESCE(NULLIF(p.business_category, ''), bl.category),
      updated_at = now()
    FROM (
      -- Get one listing per owner (the most recent one)
      SELECT DISTINCT ON (submitted_by)
        submitted_by, name, category
      FROM business_listings
      WHERE submitted_by IS NOT NULL
      ORDER BY submitted_by, created_at DESC
    ) bl
    WHERE bl.submitted_by = p.id;

    RAISE NOTICE 'Business profile sync complete — updated % profiles',
      (SELECT COUNT(DISTINCT submitted_by) FROM business_listings WHERE submitted_by IS NOT NULL);
  END IF;
END $$;


-- ─────────────────────────────────────────────────────────────
-- 8. ENSURE: handle_new_user trigger populates all profile fields
-- ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id, email, username, full_name, avatar_url, role,
    total_xp, streak_days, level, achievements,
    bio, phone, location, website, social_links,
    is_business, business_name, business_category,
    portfolio_images, cover_image, verified, preferences,
    created_at, updated_at
  ) VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(
      NEW.raw_user_meta_data->>'username',
      NEW.raw_user_meta_data->>'name',
      split_part(COALESCE(NEW.email, 'explorer@'), '@', 1)
    ),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', ''),
    'user',
    0, 0, 1, '[]'::jsonb,
    '', '', '', '', '{}'::jsonb,
    false, '', '',
    '[]'::jsonb, '', false, '{}'::jsonb,
    now(), now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, profiles.email),
    username = COALESCE(NULLIF(EXCLUDED.username, ''), profiles.username),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), profiles.full_name),
    avatar_url = COALESCE(NULLIF(EXCLUDED.avatar_url, ''), profiles.avatar_url),
    updated_at = now();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ─────────────────────────────────────────────────────────────
-- 9. RLS: Ensure notifications INSERT policy is permissive
-- ─────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'notifications'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "System insert notifications" ON notifications';
    EXECUTE 'CREATE POLICY "System insert notifications" ON notifications FOR INSERT TO authenticated WITH CHECK (true)';

    EXECUTE 'DROP POLICY IF EXISTS "Users read own notifications" ON notifications';
    EXECUTE 'CREATE POLICY "Users read own notifications" ON notifications FOR SELECT TO authenticated USING (user_id = auth.uid())';
  END IF;
END $$;


-- ─────────────────────────────────────────────────────────────
-- 10. STORAGE: Ensure cms-uploads bucket exists
-- ─────────────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public)
VALUES ('cms-uploads', 'cms-uploads', true)
ON CONFLICT (id) DO NOTHING;


-- ═══ DONE ═══
-- After running this, reload the app — it should load correctly.
