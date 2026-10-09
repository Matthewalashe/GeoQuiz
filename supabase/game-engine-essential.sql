-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ══════════════════════════════════════════════════════════════════
-- FIX: Ensure unique constraints exist on all tables that use ON CONFLICT
-- (older migrations may have created tables without PRIMARY KEYs)
-- ══════════════════════════════════════════════════════════════════
DO $$ BEGIN
  -- coin_config.key
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'coin_config'::regclass AND contype IN ('p','u')) THEN
    ALTER TABLE coin_config ADD CONSTRAINT coin_config_pkey PRIMARY KEY (key);
  END IF;
EXCEPTION WHEN undefined_table THEN NULL; WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
  -- game_config.slug
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'game_config'::regclass AND contype IN ('p','u')) THEN
    ALTER TABLE game_config ADD CONSTRAINT game_config_pkey PRIMARY KEY (slug);
  END IF;
EXCEPTION WHEN undefined_table THEN NULL; WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
  -- store_items.slug
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'store_items'::regclass AND contype IN ('p','u')) THEN
    ALTER TABLE store_items ADD CONSTRAINT store_items_pkey PRIMARY KEY (slug);
  END IF;
EXCEPTION WHEN undefined_table THEN NULL; WHEN OTHERS THEN NULL;
END $$;

-- 1. wallets
CREATE TABLE IF NOT EXISTS wallets (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  balance integer NOT NULL DEFAULT 0,
  lifetime_coins integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read own wallet" ON wallets;
CREATE POLICY "Users can read own wallet" ON wallets FOR SELECT USING (auth.uid() = user_id);

-- 2. coin_config
CREATE TABLE IF NOT EXISTS coin_config (
  key text PRIMARY KEY,
  value integer NOT NULL,
  description text
);
ALTER TABLE coin_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read coin_config" ON coin_config;
CREATE POLICY "Public read coin_config" ON coin_config FOR SELECT USING (true);

INSERT INTO coin_config (key, value, description) VALUES
  ('daily_login', 5, 'Daily login reward'),
  ('level_complete', 10, 'Reward for completing a level'),
  ('perfect_score', 25, 'Bonus for perfect score'),
  ('share_result', 3, 'Reward for sharing result'),
  ('community_question', 10, 'Reward for approved community question'),
  ('daily_challenge', 15, 'Reward for daily challenge'),
  ('buy_lives_cost', 50, 'Cost to buy max lives'),
  ('streak_7', 50, '7 day streak bonus'),
  ('streak_30', 200, '30 day streak bonus'),
  ('streak_100', 500, '100 day streak bonus')
ON CONFLICT (key) DO NOTHING;

-- 3. coin_transactions
CREATE TABLE IF NOT EXISTS coin_transactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  amount integer NOT NULL,
  source text NOT NULL,
  game_type text,
  level integer,
  description text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE coin_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read own transactions" ON coin_transactions;
CREATE POLICY "Users can read own transactions" ON coin_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_coin_transactions_user_id ON coin_transactions(user_id);

-- 4. user_streaks
CREATE TABLE IF NOT EXISTS user_streaks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  last_played_date date,
  has_streak_shield boolean NOT NULL DEFAULT false,
  total_logins integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE user_streaks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read own streaks" ON user_streaks;
CREATE POLICY "Users can read own streaks" ON user_streaks FOR SELECT USING (auth.uid() = user_id);

-- 5. user_lives
CREATE TABLE IF NOT EXISTS user_lives (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  lives integer NOT NULL DEFAULT 5,
  max_lives integer NOT NULL DEFAULT 5,
  last_regen_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE user_lives ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read own lives" ON user_lives;
CREATE POLICY "Users can read own lives" ON user_lives FOR SELECT USING (auth.uid() = user_id);

-- 6. game_config
CREATE TABLE IF NOT EXISTS game_config (
  slug text PRIMARY KEY,
  name text NOT NULL,
  description text,
  icon text,
  max_levels integer NOT NULL DEFAULT 50,
  is_enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  route text,
  image_url text,
  og_image_url text,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE game_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read game_config" ON game_config;
CREATE POLICY "Public read game_config" ON game_config FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin manage game_config" ON game_config;
CREATE POLICY "Admin manage game_config" ON game_config USING (false); -- Adjust admin check as needed

INSERT INTO game_config (slug, name, is_enabled, sort_order, route) VALUES
  ('map_quiz', 'Map Quiz', true, 1, '/game'),
  ('postcards', 'Postcards', true, 2, '/postcards'),
  ('guessword', 'Guessword', true, 3, '/wordgame'),
  ('trivia', 'Trivia', true, 4, '/trivia'),
  ('pinpoint', 'PinPoint', true, 5, '/pinpoint'),
  ('flagstack', 'FlagStack', true, 6, '/flagstack'),
  ('puzzle', 'Puzzle', true, 7, '/puzzle'),
  ('crossword', 'Crossword', true, 8, '/crossword'),
  ('adventure', 'Adventure', true, 9, '/adventure'),
  ('story', 'Story Mode', true, 10, '/story')
ON CONFLICT (slug) DO UPDATE SET route = EXCLUDED.route, sort_order = EXCLUDED.sort_order;

-- 7. level_config
CREATE TABLE IF NOT EXISTS level_config (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  level_min integer NOT NULL,
  level_max integer NOT NULL,
  difficulty integer NOT NULL DEFAULT 1,
  time_limit_secs integer NOT NULL DEFAULT 30,
  description text
);
ALTER TABLE level_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read level_config" ON level_config;
CREATE POLICY "Public read level_config" ON level_config FOR SELECT USING (true);

INSERT INTO level_config (level_min, level_max, difficulty, description) VALUES
  (1, 10, 1, 'Easy'),
  (11, 25, 2, 'Medium'),
  (26, 50, 3, 'Hard')
ON CONFLICT DO NOTHING;

-- 8. store_items
CREATE TABLE IF NOT EXISTS store_items (
  slug text PRIMARY KEY,
  name text NOT NULL,
  description text,
  emoji text,
  price integer NOT NULL,
  category text NOT NULL DEFAULT 'powerup',
  is_available boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  max_uses integer,
  created_at timestamptz DEFAULT now()
);
-- Ensure columns exist (in case table was created by an older migration)
DO $$ BEGIN
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS price integer NOT NULL DEFAULT 0;
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS emoji text;
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS description text;
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS max_uses integer;
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true;
  ALTER TABLE store_items ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'powerup';
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
ALTER TABLE store_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read store_items" ON store_items;
CREATE POLICY "Public read store_items" ON store_items FOR SELECT USING (true);
-- Ensure slug has a unique constraint (older migrations may lack it)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'store_items'::regclass AND contype IN ('p','u') AND conkey @> ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'store_items'::regclass AND attname = 'slug')]
  ) THEN
    ALTER TABLE store_items ADD CONSTRAINT store_items_slug_key UNIQUE (slug);
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

INSERT INTO store_items (slug, name, price, category, is_available) VALUES
  ('streak_shield', 'Streak Shield', 30, 'powerup', true),
  ('extra_lives', 'Extra Lives', 50, 'powerup', true),
  ('double_xp', 'Double XP', 75, 'powerup', true),
  ('hint_pack', 'Hint Pack', 40, 'powerup', true),
  ('skip_question', 'Skip Question', 20, 'powerup', true)
ON CONFLICT (slug) DO NOTHING;

-- 9. user_purchases
CREATE TABLE IF NOT EXISTS user_purchases (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  item_slug text REFERENCES store_items(slug) NOT NULL,
  purchased_at timestamptz DEFAULT now(),
  uses_remaining integer
);
ALTER TABLE user_purchases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own purchases" ON user_purchases;
CREATE POLICY "Users manage own purchases" ON user_purchases FOR ALL USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_user_purchases_user_id ON user_purchases(user_id);

-- 10. user_game_progress
CREATE TABLE IF NOT EXISTS user_game_progress (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  game_type text NOT NULL,
  highest_level_reached integer NOT NULL DEFAULT 0,
  total_coins_earned_here integer NOT NULL DEFAULT 0,
  total_games_played integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, game_type)
);
ALTER TABLE user_game_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own progress" ON user_game_progress;
CREATE POLICY "Users read own progress" ON user_game_progress FOR SELECT USING (auth.uid() = user_id);

-- 11. questions
CREATE TABLE IF NOT EXISTS questions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  game_type text NOT NULL,
  category text,
  difficulty integer NOT NULL DEFAULT 1,
  question_text text NOT NULL,
  options jsonb,
  correct_answer text NOT NULL,
  source text DEFAULT 'system',
  submitted_by uuid REFERENCES auth.users(id),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read active questions" ON questions;
CREATE POLICY "Public read active questions" ON questions FOR SELECT USING (is_active = true);
DROP POLICY IF EXISTS "Auth insert questions" ON questions;
CREATE POLICY "Auth insert questions" ON questions FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE INDEX IF NOT EXISTS idx_questions_game_type ON questions(game_type);

-- 12. user_question_history
CREATE TABLE IF NOT EXISTS user_question_history (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  question_id uuid REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  was_correct boolean NOT NULL,
  answered_at timestamptz DEFAULT now()
);
ALTER TABLE user_question_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own history" ON user_question_history;
CREATE POLICY "Users manage own history" ON user_question_history FOR ALL USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_uqh_user_id ON user_question_history(user_id);

-- 13. seasons
CREATE TABLE IF NOT EXISTS seasons (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE seasons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read seasons" ON seasons;
CREATE POLICY "Public read seasons" ON seasons FOR SELECT USING (true);

INSERT INTO seasons (name, start_date, end_date, is_active)
VALUES ('Season 1', '2025-07-01', '2025-12-31', true)
ON CONFLICT DO NOTHING;

-- 14. season_progress
CREATE TABLE IF NOT EXISTS season_progress (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  season_id uuid REFERENCES seasons(id) ON DELETE CASCADE NOT NULL,
  coins_earned_this_season integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, season_id)
);
ALTER TABLE season_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own season progress" ON season_progress;
CREATE POLICY "Users read own season progress" ON season_progress FOR SELECT USING (auth.uid() = user_id);

-- MESSAGING TABLES
CREATE TABLE IF NOT EXISTS conversations (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    title text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can access their conversations" ON conversations;
CREATE POLICY "Users can access their conversations" ON conversations
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM conversation_participants cp
            WHERE cp.conversation_id = conversations.id
            AND cp.user_id = auth.uid()
        )
    );

CREATE TABLE IF NOT EXISTS conversation_participants (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    joined_at timestamptz DEFAULT now(),
    UNIQUE(conversation_id, user_id)
);
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read participants in their conversations" ON conversation_participants;
CREATE POLICY "Users can read participants in their conversations" ON conversation_participants
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM conversation_participants cp
            WHERE cp.conversation_id = conversation_participants.conversation_id
            AND cp.user_id = auth.uid()
        )
    );

CREATE TABLE IF NOT EXISTS messages (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    content text NOT NULL,
    is_official boolean DEFAULT false,
    is_deleted boolean DEFAULT false,
    created_at timestamptz DEFAULT now()
);
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read messages in their conversations" ON messages;
CREATE POLICY "Users can read messages in their conversations" ON messages
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM conversation_participants cp
            WHERE cp.conversation_id = messages.conversation_id
            AND cp.user_id = auth.uid()
        )
    );
DROP POLICY IF EXISTS "Users can insert messages to their conversations" ON messages;
CREATE POLICY "Users can insert messages to their conversations" ON messages
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM conversation_participants cp
            WHERE cp.conversation_id = messages.conversation_id
            AND cp.user_id = auth.uid()
        )
        AND auth.uid() = sender_id
    );

CREATE TABLE IF NOT EXISTS gallery_posts (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    image_url text NOT NULL,
    caption text,
    created_at timestamptz DEFAULT now()
);
ALTER TABLE gallery_posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read gallery_posts" ON gallery_posts;
CREATE POLICY "Public read gallery_posts" ON gallery_posts FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users manage own gallery_posts" ON gallery_posts;
CREATE POLICY "Users manage own gallery_posts" ON gallery_posts FOR ALL USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS gallery_likes (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    post_id uuid REFERENCES gallery_posts(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at timestamptz DEFAULT now(),
    UNIQUE(post_id, user_id)
);
ALTER TABLE gallery_likes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read gallery_likes" ON gallery_likes;
CREATE POLICY "Public read gallery_likes" ON gallery_likes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users manage own gallery_likes" ON gallery_likes;
CREATE POLICY "Users manage own gallery_likes" ON gallery_likes FOR ALL USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION update_conversation_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE conversations
    SET updated_at = now()
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_conversation_timestamp ON messages;
CREATE TRIGGER trigger_update_conversation_timestamp
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION update_conversation_timestamp();


-- FUNCTIONS

-- 15. ensure_game_profile
CREATE OR REPLACE FUNCTION ensure_game_profile(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO wallets (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO user_lives (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO user_streaks (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  RETURN json_build_object('status', 'success');
END;
$$;

-- 16. award_coins
CREATE OR REPLACE FUNCTION award_coins(p_user_id uuid, p_source text, p_game_type text DEFAULT NULL, p_level integer DEFAULT NULL, p_desc text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_amount integer;
  v_new_balance integer;
BEGIN
  -- Lookup coin amount
  SELECT value INTO v_amount FROM coin_config WHERE key = p_source;
  IF v_amount IS NULL THEN
    v_amount := 0;
  END IF;

  IF v_amount > 0 THEN
    INSERT INTO coin_transactions (user_id, amount, source, game_type, level, description)
    VALUES (p_user_id, v_amount, p_source, p_game_type, p_level, p_desc);
    
    UPDATE wallets
    SET balance = balance + v_amount,
        lifetime_coins = lifetime_coins + v_amount,
        updated_at = now()
    WHERE user_id = p_user_id
    RETURNING balance INTO v_new_balance;
  ELSE
    SELECT balance INTO v_new_balance FROM wallets WHERE user_id = p_user_id;
  END IF;

  RETURN json_build_object('amount', v_amount, 'new_balance', v_new_balance);
END;
$$;

-- 17. spend_coins
CREATE OR REPLACE FUNCTION spend_coins(p_user_id uuid, p_amount integer, p_desc text DEFAULT 'Purchase')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_balance integer;
BEGIN
  SELECT balance INTO v_balance FROM wallets WHERE user_id = p_user_id FOR UPDATE;
  
  IF v_balance IS NULL OR v_balance < p_amount THEN
    RETURN json_build_object('success', false, 'message', 'Insufficient coins', 'new_balance', v_balance);
  END IF;
  
  UPDATE wallets
  SET balance = balance - p_amount,
      updated_at = now()
  WHERE user_id = p_user_id
  RETURNING balance INTO v_balance;

  INSERT INTO coin_transactions (user_id, amount, source, description)
  VALUES (p_user_id, -p_amount, 'spend', p_desc);

  RETURN json_build_object('success', true, 'new_balance', v_balance);
END;
$$;

-- 18. regenerate_lives
CREATE OR REPLACE FUNCTION regenerate_lives(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_record user_lives%ROWTYPE;
  v_minutes_passed integer;
  v_lives_to_add integer;
  v_new_lives integer;
  v_seconds_until_next integer;
BEGIN
  SELECT * INTO v_record FROM user_lives WHERE user_id = p_user_id FOR UPDATE;
  
  IF v_record IS NULL THEN
    RETURN json_build_object('lives', 0, 'max_lives', 5, 'seconds_until_next', 0);
  END IF;

  IF v_record.lives >= v_record.max_lives THEN
    RETURN json_build_object('lives', v_record.lives, 'max_lives', v_record.max_lives, 'seconds_until_next', 0);
  END IF;

  v_minutes_passed := FLOOR(EXTRACT(EPOCH FROM (now() - v_record.last_regen_at)) / 60);
  v_lives_to_add := FLOOR(v_minutes_passed / 30);
  
  IF v_lives_to_add > 0 THEN
    v_new_lives := LEAST(v_record.lives + v_lives_to_add, v_record.max_lives);
    
    UPDATE user_lives
    SET lives = v_new_lives,
        last_regen_at = last_regen_at + (v_lives_to_add * interval '30 minutes')
    WHERE user_id = p_user_id
    RETURNING * INTO v_record;
  END IF;

  IF v_record.lives < v_record.max_lives THEN
    v_seconds_until_next := 1800 - (EXTRACT(EPOCH FROM (now() - v_record.last_regen_at))::integer % 1800);
  ELSE
    v_seconds_until_next := 0;
  END IF;

  RETURN json_build_object('lives', v_record.lives, 'max_lives', v_record.max_lives, 'seconds_until_next', v_seconds_until_next);
END;
$$;

-- 19. use_life
CREATE OR REPLACE FUNCTION use_life(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_record user_lives%ROWTYPE;
BEGIN
  -- Trigger regen first
  PERFORM regenerate_lives(p_user_id);
  
  SELECT * INTO v_record FROM user_lives WHERE user_id = p_user_id FOR UPDATE;
  
  IF v_record.lives > 0 THEN
    UPDATE user_lives
    SET lives = lives - 1,
        last_regen_at = CASE WHEN lives = max_lives THEN now() ELSE last_regen_at END
    WHERE user_id = p_user_id
    RETURNING * INTO v_record;
    
    RETURN json_build_object('success', true, 'remaining_lives', v_record.lives);
  ELSE
    RETURN json_build_object('success', false, 'remaining_lives', 0);
  END IF;
END;
$$;

-- 20. buy_lives
CREATE OR REPLACE FUNCTION buy_lives(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_cost integer;
  v_spend_result jsonb;
BEGIN
  SELECT value INTO v_cost FROM coin_config WHERE key = 'buy_lives_cost';
  IF v_cost IS NULL THEN v_cost := 50; END IF;
  
  v_spend_result := spend_coins(p_user_id, v_cost, 'Buy max lives');
  
  IF (v_spend_result->>'success')::boolean THEN
    UPDATE user_lives
    SET lives = max_lives
    WHERE user_id = p_user_id;
    RETURN json_build_object('success', true, 'message', 'Lives refilled');
  ELSE
    RETURN v_spend_result;
  END IF;
END;
$$;

-- 21. process_daily_login
CREATE OR REPLACE FUNCTION process_daily_login(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_streak user_streaks%ROWTYPE;
  v_today date := current_date;
  v_yesterday date := current_date - interval '1 day';
  v_coins_awarded integer := 0;
BEGIN
  PERFORM ensure_game_profile(p_user_id);
  
  SELECT * INTO v_streak FROM user_streaks WHERE user_id = p_user_id FOR UPDATE;
  
  IF v_streak.last_played_date = v_today THEN
    RETURN json_build_object('status', 'already_logged_in');
  END IF;

  IF v_streak.last_played_date = v_yesterday THEN
    v_streak.current_streak := v_streak.current_streak + 1;
  ELSE
    IF v_streak.has_streak_shield AND v_streak.last_played_date < v_yesterday THEN
      v_streak.current_streak := v_streak.current_streak + 1;
      v_streak.has_streak_shield := false;
    ELSE
      v_streak.current_streak := 1;
    END IF;
  END IF;
  
  IF v_streak.current_streak > v_streak.longest_streak THEN
    v_streak.longest_streak := v_streak.current_streak;
  END IF;

  UPDATE user_streaks
  SET current_streak = v_streak.current_streak,
      longest_streak = v_streak.longest_streak,
      last_played_date = v_today,
      total_logins = total_logins + 1,
      has_streak_shield = v_streak.has_streak_shield,
      updated_at = now()
  WHERE user_id = p_user_id;

  -- Base reward
  PERFORM award_coins(p_user_id, 'daily_login');
  
  -- Milestone bonuses
  IF v_streak.current_streak = 7 THEN
    PERFORM award_coins(p_user_id, 'streak_7');
  ELSIF v_streak.current_streak = 30 THEN
    PERFORM award_coins(p_user_id, 'streak_30');
  ELSIF v_streak.current_streak = 100 THEN
    PERFORM award_coins(p_user_id, 'streak_100');
  END IF;

  RETURN json_build_object('status', 'success', 'streak', v_streak.current_streak);
END;
$$;

-- 22. complete_level
CREATE OR REPLACE FUNCTION complete_level(p_user_id uuid, p_game_type text, p_level integer, p_correct integer, p_total integer, p_answers jsonb DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_coins_earned integer := 0;
  v_award_res jsonb;
  v_progress user_game_progress%ROWTYPE;
BEGIN
  v_award_res := award_coins(p_user_id, 'level_complete', p_game_type, p_level);
  v_coins_earned := (v_award_res->>'amount')::integer;
  
  IF p_correct = p_total AND p_total > 0 THEN
    v_award_res := award_coins(p_user_id, 'perfect_score', p_game_type, p_level);
    v_coins_earned := v_coins_earned + (v_award_res->>'amount')::integer;
  END IF;

  INSERT INTO user_game_progress (user_id, game_type, highest_level_reached, total_coins_earned_here, total_games_played)
  VALUES (p_user_id, p_game_type, p_level, v_coins_earned, 1)
  ON CONFLICT (user_id, game_type) DO UPDATE
  SET highest_level_reached = GREATEST(user_game_progress.highest_level_reached, EXCLUDED.highest_level_reached),
      total_coins_earned_here = user_game_progress.total_coins_earned_here + EXCLUDED.total_coins_earned_here,
      total_games_played = user_game_progress.total_games_played + 1,
      updated_at = now()
  RETURNING * INTO v_progress;
  
  RETURN json_build_object('coins_earned', v_coins_earned, 'highest_level', v_progress.highest_level_reached);
END;
$$;

-- 23. purchase_store_item
CREATE OR REPLACE FUNCTION purchase_store_item(p_user_id uuid, p_item_slug text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item store_items%ROWTYPE;
  v_spend_result jsonb;
BEGIN
  SELECT * INTO v_item FROM store_items WHERE slug = p_item_slug;
  
  IF v_item IS NULL OR NOT v_item.is_available THEN
    RETURN json_build_object('success', false, 'message', 'Item not available');
  END IF;
  
  v_spend_result := spend_coins(p_user_id, v_item.price, 'Purchase ' || v_item.name);
  
  IF (v_spend_result->>'success')::boolean THEN
    INSERT INTO user_purchases (user_id, item_slug, uses_remaining)
    VALUES (p_user_id, p_item_slug, v_item.max_uses);
    
    RETURN json_build_object('success', true, 'message', 'Item purchased');
  ELSE
    RETURN v_spend_result;
  END IF;
END;
$$;

-- Enable Realtime
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime;
COMMIT;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE user_lives;
ALTER PUBLICATION supabase_realtime ADD TABLE wallets;

-- ═══════════════════════════════════════════════════════════════
-- NOTIFICATION SYSTEM
-- ═══════════════════════════════════════════════════════════════

-- Profile view tracking
CREATE TABLE IF NOT EXISTS profile_views (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  viewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  viewed_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  viewed_at timestamptz DEFAULT now()
);
ALTER TABLE profile_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can insert profile views" ON profile_views;
CREATE POLICY "Users can insert profile views" ON profile_views FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Users can read own views" ON profile_views;
CREATE POLICY "Users can read own views" ON profile_views FOR SELECT USING (auth.uid() = viewed_user_id);
CREATE INDEX IF NOT EXISTS idx_profile_views_viewed ON profile_views(viewed_user_id);

-- Push subscriptions table
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  endpoint text NOT NULL,
  p256dh text,
  auth_key text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, endpoint)
);
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own subscriptions" ON push_subscriptions;
CREATE POLICY "Users manage own subscriptions" ON push_subscriptions FOR ALL USING (auth.uid() = user_id);

-- Trigger: create notification when a new message is received
CREATE OR REPLACE FUNCTION notify_on_new_message()
RETURNS TRIGGER AS $$
DECLARE
  v_recipient_id uuid;
  v_sender_name text;
  v_content_preview text;
BEGIN
  -- Find recipient (the other participant)
  SELECT cp.user_id INTO v_recipient_id
  FROM conversation_participants cp
  WHERE cp.conversation_id = NEW.conversation_id
    AND cp.user_id != NEW.sender_id
  LIMIT 1;

  IF v_recipient_id IS NULL THEN RETURN NEW; END IF;

  -- Get sender name
  SELECT COALESCE(username, full_name, 'Someone') INTO v_sender_name
  FROM profiles WHERE id = NEW.sender_id;

  -- Preview (first 80 chars)
  v_content_preview := LEFT(NEW.content, 80);

  -- Insert in-app notification
  INSERT INTO notifications (user_id, type, title, body, icon, link, read)
  VALUES (
    v_recipient_id,
    'message',
    '💬 ' || v_sender_name,
    v_content_preview,
    '💬',
    '/messages/' || NEW.conversation_id::text,
    false
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_notify_new_message ON messages;
CREATE TRIGGER trigger_notify_new_message
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION notify_on_new_message();

-- Trigger: create notification when profile is viewed
CREATE OR REPLACE FUNCTION notify_on_profile_view()
RETURNS TRIGGER AS $$
DECLARE
  v_viewer_name text;
BEGIN
  -- Don't notify self-views
  IF NEW.viewer_id IS NULL OR NEW.viewer_id = NEW.viewed_user_id THEN RETURN NEW; END IF;

  -- Rate limit: max 1 notification per viewer per viewed user per day
  IF EXISTS (
    SELECT 1 FROM profile_views
    WHERE viewer_id = NEW.viewer_id
      AND viewed_user_id = NEW.viewed_user_id
      AND viewed_at > now() - interval '24 hours'
      AND id != NEW.id
  ) THEN RETURN NEW; END IF;

  -- Get viewer name
  SELECT COALESCE(username, full_name, 'Someone') INTO v_viewer_name
  FROM profiles WHERE id = NEW.viewer_id;

  -- Insert notification
  INSERT INTO notifications (user_id, type, title, body, icon, link, read)
  VALUES (
    NEW.viewed_user_id,
    'profile_view',
    '👀 Profile viewed',
    v_viewer_name || ' viewed your profile',
    '👀',
    '/profile/' || NEW.viewer_id::text,
    false
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_notify_profile_view ON profile_views;
CREATE TRIGGER trigger_notify_profile_view
AFTER INSERT ON profile_views
FOR EACH ROW
EXECUTE FUNCTION notify_on_profile_view();

-- Email notification function (uses Supabase pg_net for HTTP calls)
-- This sends to a webhook/edge function that handles actual email delivery
CREATE OR REPLACE FUNCTION send_email_notification(
  p_user_id uuid,
  p_subject text,
  p_body text
) RETURNS void AS $$
DECLARE
  v_email text;
BEGIN
  -- Get user email from auth.users
  SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
  IF v_email IS NULL THEN RETURN; END IF;

  -- Use Supabase's built-in auth.email() or pg_net to call an email endpoint
  -- For now, log the intent — actual email delivery requires Edge Function or external service
  INSERT INTO notifications (user_id, type, title, body, icon, link, read)
  VALUES (
    p_user_id,
    'email_queued',
    '📧 Email: ' || p_subject,
    'Email queued for ' || v_email || ': ' || p_body,
    '📧',
    NULL,
    true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure notifications table exists (may already exist)
CREATE TABLE IF NOT EXISTS notifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  type text NOT NULL DEFAULT 'general',
  title text NOT NULL,
  body text,
  icon text DEFAULT '🔔',
  link text,
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own notifications" ON notifications;
CREATE POLICY "Users read own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own notifications" ON notifications;
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "System can insert notifications" ON notifications;
CREATE POLICY "System can insert notifications" ON notifications FOR INSERT WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id) WHERE read = false;

-- Add realtime publication for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- ══════════════════════════════════════════════════════
-- Game Challenge Notifications
-- ══════════════════════════════════════════════════════

-- Table to track game challenges between users
CREATE TABLE IF NOT EXISTS game_challenges (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  challenger_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  challenged_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  game_slug text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending, accepted, completed, declined
  challenger_score integer,
  challenged_score integer,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE game_challenges ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read own challenges" ON game_challenges;
CREATE POLICY "Users can read own challenges" ON game_challenges FOR SELECT 
  USING (auth.uid() = challenger_id OR auth.uid() = challenged_id);
DROP POLICY IF EXISTS "Users can create challenges" ON game_challenges;
CREATE POLICY "Users can create challenges" ON game_challenges FOR INSERT 
  WITH CHECK (auth.uid() = challenger_id);
DROP POLICY IF EXISTS "Users can update own challenges" ON game_challenges;
CREATE POLICY "Users can update own challenges" ON game_challenges FOR UPDATE 
  USING (auth.uid() = challenger_id OR auth.uid() = challenged_id);
CREATE INDEX IF NOT EXISTS idx_challenges_challenged ON game_challenges(challenged_id) WHERE status = 'pending';

-- Trigger: notify challenged user via app + email
CREATE OR REPLACE FUNCTION notify_on_game_challenge()
RETURNS TRIGGER AS $$
DECLARE
  v_challenger_name text;
  v_game_name text;
BEGIN
  SELECT COALESCE(username, full_name, 'Someone') INTO v_challenger_name
  FROM profiles WHERE id = NEW.challenger_id;
  
  SELECT COALESCE(name, slug) INTO v_game_name
  FROM game_config WHERE slug = NEW.game_slug;

  -- App notification
  INSERT INTO notifications (user_id, type, title, body, icon, link, read)
  VALUES (
    NEW.challenged_id,
    'game_challenge',
    '🎮 Game Challenge!',
    v_challenger_name || ' challenged you to ' || COALESCE(v_game_name, 'a game') || '!',
    '🎮',
    '/play?challenge=' || NEW.challenger_id::text,
    false
  );

  -- Email notification
  PERFORM send_email_notification(
    NEW.challenged_id,
    '🎮 You''ve been challenged!',
    v_challenger_name || ' challenged you to ' || COALESCE(v_game_name, 'a game') || ' on Wanda. Open the app to accept!'
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_notify_game_challenge ON game_challenges;
CREATE TRIGGER trigger_notify_game_challenge
AFTER INSERT ON game_challenges
FOR EACH ROW
EXECUTE FUNCTION notify_on_game_challenge();

-- ══════════════════════════════════════════════════════
-- One-time notification to all business owners
-- Run this once to notify existing business owners to update their profiles
-- ══════════════════════════════════════════════════════
DO $$ 
DECLARE
  v_user_id uuid;
BEGIN
  FOR v_user_id IN 
    SELECT DISTINCT submitted_by FROM business_listings 
    WHERE submitted_by IS NOT NULL AND status = 'approved'
  LOOP
    -- Only insert if they haven't already been notified about this
    IF NOT EXISTS (
      SELECT 1 FROM notifications 
      WHERE user_id = v_user_id AND type = 'portfolio_reminder'
    ) THEN
      -- App notification
      INSERT INTO notifications (user_id, type, title, body, icon, link, read)
      VALUES (
        v_user_id,
        'portfolio_reminder',
        '🏪 Update Your Shop Profile!',
        'Your Wanda profile now shows your shop to visitors! Add photos, update your description, and make a great first impression.',
        '🏪',
        '/dashboard',
        false
      );
      -- Email notification  
      PERFORM send_email_notification(
        v_user_id,
        '🏪 Your Wanda shop profile just got better!',
        'Great news! Your Wanda profile now shows your shop directly to visitors. Log in to add photos, update your description, and make a great first impression. Visit: https://visitnaija.online/dashboard'
      );
    END IF;
  END LOOP;
END $$;
