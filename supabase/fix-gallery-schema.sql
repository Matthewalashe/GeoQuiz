-- ═══════════════════════════════════════════════════════════════════
-- FIX GALLERY SCHEMA + ADD SELLER POSTS
-- Run in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════════

-- ─── 1. FIX gallery_posts TABLE ────────────────────────────────────
-- The table was created with wrong columns (image_url instead of file_url,
-- missing listing_id). This migration adds the missing columns safely.

ALTER TABLE gallery_posts ADD COLUMN IF NOT EXISTS listing_id uuid;
ALTER TABLE gallery_posts ADD COLUMN IF NOT EXISTS file_url text;
ALTER TABLE gallery_posts ADD COLUMN IF NOT EXISTS file_type text DEFAULT 'image';
ALTER TABLE gallery_posts ADD COLUMN IF NOT EXISTS file_size_bytes integer DEFAULT 0;

-- Make old image_url nullable (kept for backward compat)
DO $$ BEGIN
  ALTER TABLE gallery_posts ALTER COLUMN image_url DROP NOT NULL;
EXCEPTION WHEN others THEN NULL;
END $$;

-- Add indexes if missing
CREATE INDEX IF NOT EXISTS idx_gallery_listing ON gallery_posts(listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gallery_user ON gallery_posts(user_id);

-- Ensure RLS policies exist
ALTER TABLE gallery_posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "gal_select" ON gallery_posts;
CREATE POLICY "gal_select" ON gallery_posts FOR SELECT USING (true);
DROP POLICY IF EXISTS "gal_insert" ON gallery_posts;
CREATE POLICY "gal_insert" ON gallery_posts FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "gal_delete" ON gallery_posts;
CREATE POLICY "gal_delete" ON gallery_posts FOR DELETE USING (user_id = auth.uid());
DROP POLICY IF EXISTS "gal_update" ON gallery_posts;
CREATE POLICY "gal_update" ON gallery_posts FOR UPDATE USING (user_id = auth.uid());

-- ─── 2. STORAGE DELETE POLICY ──────────────────────────────────────
-- Missing DELETE policy on media bucket means deleted gallery items
-- leave orphaned files forever.

-- Ensure media bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Add DELETE policy (was missing)
DROP POLICY IF EXISTS "auth_delete_media" ON storage.objects;
CREATE POLICY "auth_delete_media" ON storage.objects FOR DELETE
  USING (bucket_id = 'media' AND auth.role() = 'authenticated');

-- Ensure other policies exist
DROP POLICY IF EXISTS "auth_upload_media" ON storage.objects;
CREATE POLICY "auth_upload_media" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'media' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "public_view_media" ON storage.objects;
CREATE POLICY "public_view_media" ON storage.objects FOR SELECT
  USING (bucket_id = 'media');

DROP POLICY IF EXISTS "auth_update_media" ON storage.objects;
CREATE POLICY "auth_update_media" ON storage.objects FOR UPDATE
  USING (bucket_id = 'media' AND auth.role() = 'authenticated');

-- ─── 3. SELLER POSTS TABLE ─────────────────────────────────────────
-- Lightweight post system: sellers can post updates that auto-expire
-- after 24 hours and are then automatically deleted.

CREATE TABLE IF NOT EXISTS seller_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  listing_id uuid NOT NULL REFERENCES business_listings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'update' CHECK (type IN ('update', 'offer', 'gig')),
  title text,
  body text CHECK (char_length(body) <= 500),
  image_url text,
  price text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_seller_posts_listing ON seller_posts(listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_seller_posts_user ON seller_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_seller_posts_expires ON seller_posts(expires_at);

ALTER TABLE seller_posts ENABLE ROW LEVEL SECURITY;

-- Anyone can read non-expired posts
DROP POLICY IF EXISTS "sp_select" ON seller_posts;
CREATE POLICY "sp_select" ON seller_posts FOR SELECT
  USING (expires_at > now());

-- Only the post author can insert
DROP POLICY IF EXISTS "sp_insert" ON seller_posts;
CREATE POLICY "sp_insert" ON seller_posts FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Only the post author can delete
DROP POLICY IF EXISTS "sp_delete" ON seller_posts;
CREATE POLICY "sp_delete" ON seller_posts FOR DELETE
  USING (user_id = auth.uid());

-- Auto-delete expired posts via a scheduled function
-- (Can be called via Supabase pg_cron or a Supabase Edge Function cron)
CREATE OR REPLACE FUNCTION cleanup_expired_seller_posts()
RETURNS void AS $$
BEGIN
  DELETE FROM seller_posts WHERE expires_at < now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Schedule cleanup every hour (requires pg_cron extension)
-- Uncomment if pg_cron is enabled:
-- SELECT cron.schedule('cleanup-seller-posts', '0 * * * *', 'SELECT cleanup_expired_seller_posts()');
