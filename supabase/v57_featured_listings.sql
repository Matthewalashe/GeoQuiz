-- ═══════════════════════════════════════════════════════════════
-- GameGIS v5.7 Migration: Featured listings + sort_order
-- Run this in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════

-- 1. Add sort_order and is_featured to cms_listings
ALTER TABLE cms_listings ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 999;
ALTER TABLE cms_listings ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false;

-- 2. Add sort_order and is_featured to business_listings (for future use)
ALTER TABLE business_listings ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 999;
ALTER TABLE business_listings ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false;

-- 3. Create index for efficient sorting
CREATE INDEX IF NOT EXISTS idx_cms_listings_sort 
  ON cms_listings (is_featured DESC, sort_order ASC, name ASC) 
  WHERE status = 'published';

-- 4. Ensure notifications table exists (required for broadcastNotification)
CREATE TABLE IF NOT EXISTS notifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'info',
  title text NOT NULL,
  body text,
  icon text DEFAULT '🔔',
  link text,
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- 5. RLS policies for notifications
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Users can read their own notifications
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can read own notifications' AND tablename = 'notifications') THEN
    CREATE POLICY "Users can read own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
  END IF;
END $$;

-- Users can update their own notifications (mark as read)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can update own notifications' AND tablename = 'notifications') THEN
    CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);
  END IF;
END $$;

-- Users can delete their own notifications
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can delete own notifications' AND tablename = 'notifications') THEN
    CREATE POLICY "Users can delete own notifications" ON notifications FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

-- Admins/service role can insert notifications for any user (for broadcast)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can insert notifications' AND tablename = 'notifications') THEN
    CREATE POLICY "Authenticated users can insert notifications" ON notifications FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  END IF;
END $$;

-- 6. Index for efficient notification queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread 
  ON notifications (user_id, read, created_at DESC);
