-- ═══════════════════════════════════════════════════════════════════
-- MESSAGING & GALLERY MIGRATION
-- Run this in Supabase SQL Editor BEFORE deploying the new features
-- ═══════════════════════════════════════════════════════════════════

-- ─── 1. CONVERSATIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ─── 2. CONVERSATION PARTICIPANTS ────────────────────────────────
CREATE TABLE IF NOT EXISTS conversation_participants (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  last_read_at timestamptz DEFAULT now(),
  UNIQUE(conversation_id, user_id)
);

-- ─── 3. MESSAGES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  content text NOT NULL CHECK (char_length(content) <= 2000),
  is_official boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  is_deleted boolean DEFAULT false
);

-- ─── 4. GALLERY POSTS (photos, videos, PDFs) ────────────────────
CREATE TABLE IF NOT EXISTS gallery_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  listing_id uuid NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  file_url text NOT NULL,
  file_type text NOT NULL DEFAULT 'image' CHECK (file_type IN ('image', 'video', 'pdf')),
  caption text CHECK (char_length(caption) <= 300),
  file_size_bytes integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- ─── 5. GALLERY LIKES ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS gallery_likes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid REFERENCES gallery_posts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- ═══════════════════════════════════════════════════════════════════
-- INDEXES
-- ═══════════════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_messages_conv_time ON messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_participants_user ON conversation_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_participants_conv ON conversation_participants(conversation_id);
CREATE INDEX IF NOT EXISTS idx_gallery_listing ON gallery_posts(listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gallery_user ON gallery_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_gallery_likes_post ON gallery_likes(post_id);
CREATE INDEX IF NOT EXISTS idx_gallery_likes_user ON gallery_likes(user_id);

-- Username search index (for user lookup)
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_full_name ON profiles(full_name);

-- ═══════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_likes ENABLE ROW LEVEL SECURITY;

-- Conversations: users see only their own
CREATE POLICY "conv_select_own" ON conversations FOR SELECT
  USING (id IN (SELECT conversation_id FROM conversation_participants WHERE user_id = auth.uid()));
CREATE POLICY "conv_insert" ON conversations FOR INSERT WITH CHECK (true);
CREATE POLICY "conv_update_own" ON conversations FOR UPDATE
  USING (id IN (SELECT conversation_id FROM conversation_participants WHERE user_id = auth.uid()));

-- Participants: see participants in your conversations
CREATE POLICY "cp_select" ON conversation_participants FOR SELECT
  USING (
    user_id = auth.uid()
    OR conversation_id IN (SELECT conversation_id FROM conversation_participants WHERE user_id = auth.uid())
  );
CREATE POLICY "cp_insert" ON conversation_participants FOR INSERT WITH CHECK (true);
CREATE POLICY "cp_update_own" ON conversation_participants FOR UPDATE
  USING (user_id = auth.uid());

-- Messages: read messages in your conversations, send in your conversations
CREATE POLICY "msg_select" ON messages FOR SELECT
  USING (conversation_id IN (
    SELECT conversation_id FROM conversation_participants WHERE user_id = auth.uid()
  ));
CREATE POLICY "msg_insert" ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND (
      -- Normal user: must be participant
      conversation_id IN (SELECT conversation_id FROM conversation_participants WHERE user_id = auth.uid())
      -- OR admin/moderator: can send anywhere
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'moderator'))
    )
  );

-- Gallery: anyone can view, owner manages
CREATE POLICY "gal_select" ON gallery_posts FOR SELECT USING (true);
CREATE POLICY "gal_insert" ON gallery_posts FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "gal_delete" ON gallery_posts FOR DELETE USING (user_id = auth.uid());
CREATE POLICY "gal_update" ON gallery_posts FOR UPDATE USING (user_id = auth.uid());

-- Gallery likes: anyone can view, users manage own
CREATE POLICY "gl_select" ON gallery_likes FOR SELECT USING (true);
CREATE POLICY "gl_insert" ON gallery_likes FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "gl_delete" ON gallery_likes FOR DELETE USING (user_id = auth.uid());

-- ═══════════════════════════════════════════════════════════════════
-- REALTIME — Enable for live messaging
-- ═══════════════════════════════════════════════════════════════════
DO $$
BEGIN
  -- Add messages table to realtime publication
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE messages;
  END IF;
  -- Add conversation_participants for read-receipt updates
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'conversation_participants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE conversation_participants;
  END IF;
END $$;

-- ═══════════════════════════════════════════════════════════════════
-- HELPER: Auto-update conversation.updated_at on new message
-- ═══════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION update_conversation_timestamp()
RETURNS trigger AS $$
BEGIN
  UPDATE conversations SET updated_at = now() WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_message_update_conv ON messages;
CREATE TRIGGER trg_message_update_conv
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_timestamp();
