-- ================================================
-- AIケアマネージャー - Supabase Schema
-- ================================================
-- IMPORTANT: Run this in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ================================================
-- 1. users table
-- ================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  line_user_id TEXT UNIQUE NOT NULL,
  display_name TEXT,
  picture_url TEXT,
  status_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast lookup by LINE user ID
CREATE INDEX IF NOT EXISTS idx_users_line_user_id ON public.users(line_user_id);

-- ================================================
-- 2. care_receivers table (要配慮個人情報)
-- ================================================
CREATE TABLE IF NOT EXISTS public.care_receivers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  -- 基本情報（非識別化）
  age INTEGER CHECK (age >= 0 AND age <= 150),
  gender TEXT CHECK (gender IN ('male', 'female', 'other', 'unknown')),
  -- 介護度（要介護レベル: 1-5, 要支援: support1, support2）
  care_level TEXT CHECK (care_level IN ('support1', 'support2', 'care1', 'care2', 'care3', 'care4', 'care5')),
  -- 認知症レベル（NMスケール等）
  dementia_level TEXT CHECK (dementia_level IN ('none', 'mild', 'moderate', 'severe')),
  -- 必要な医療ケア（JSON配列）
  -- 例: ["tube_feeding", "suction", "oxygen_therapy", "insulin_injection", "tracheotomy"]
  required_medical_care JSONB DEFAULT '[]',
  -- 移動能力
  mobility_level TEXT CHECK (mobility_level IN ('independent', 'cane', 'walker', 'wheelchair', 'bedridden')),
  -- ADL評価（日常生活動作）
  adl_score INTEGER CHECK (adl_score >= 0 AND adl_score <= 100),
  -- 希望エリア（都道府県・市区町村）
  preferred_prefecture TEXT,
  preferred_city TEXT,
  -- 予算
  monthly_budget_min INTEGER,
  monthly_budget_max INTEGER,
  -- 入居希望時期
  move_in_timing TEXT CHECK (move_in_timing IN ('urgent', 'within_1month', 'within_3months', 'within_6months', 'undecided')),
  -- 備考（フリーテキスト）
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_care_receivers_user_id ON public.care_receivers(user_id);

-- ================================================
-- 3. facilities table
-- ================================================
CREATE TABLE IF NOT EXISTS public.facilities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  facility_type TEXT NOT NULL CHECK (facility_type IN (
    'tokuyou',       -- 特別養護老人ホーム
    'roujin_hoken',  -- 介護老人保健施設
    'kaigo_iryou',   -- 介護療養型医療施設
    'yuryou_rouhin', -- 有料老人ホーム（介護付）
    'saabisu_koukou',-- サービス付き高齢者向け住宅
    'group_home',    -- グループホーム
    'day_service',   -- デイサービス
    'other'
  )),
  -- 所在地
  prefecture TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  -- 費用
  monthly_fee_min INTEGER,  -- 月額費用（万円）
  monthly_fee_max INTEGER,
  initial_cost_min INTEGER, -- 入居一時金（万円）
  initial_cost_max INTEGER,
  -- 空き状況
  vacancy_status TEXT DEFAULT 'unknown' CHECK (vacancy_status IN ('available', 'waitlist', 'full', 'unknown')),
  -- 対応可能な医療ケア
  -- 例: ["tube_feeding", "suction", "oxygen_therapy", "insulin_injection", "tracheotomy", "iv_drip"]
  supported_medical_care JSONB DEFAULT '[]',
  -- 対応介護度
  accepted_care_levels JSONB DEFAULT '["care1","care2","care3","care4","care5"]',
  -- 施設の特徴・設備
  features JSONB DEFAULT '[]',
  -- 連絡先
  phone TEXT,
  website_url TEXT,
  -- 画像URL（配列）
  image_urls JSONB DEFAULT '[]',
  -- 施設説明
  description TEXT,
  -- 評価
  rating DECIMAL(2,1) CHECK (rating >= 0 AND rating <= 5),
  review_count INTEGER DEFAULT 0,
  -- メタデータ
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_facilities_prefecture ON public.facilities(prefecture);
CREATE INDEX IF NOT EXISTS idx_facilities_city ON public.facilities(city);
CREATE INDEX IF NOT EXISTS idx_facilities_type ON public.facilities(facility_type);
CREATE INDEX IF NOT EXISTS idx_facilities_vacancy ON public.facilities(vacancy_status);
CREATE INDEX IF NOT EXISTS idx_facilities_monthly_fee ON public.facilities(monthly_fee_min, monthly_fee_max);

-- Full-text search index (Japanese)
CREATE INDEX IF NOT EXISTS idx_facilities_name_trgm ON public.facilities USING gin(name gin_trgm_ops);

-- ================================================
-- 4. chat_logs table
-- ================================================
CREATE TABLE IF NOT EXISTS public.chat_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  -- content は PII マスキング済みのデータを保存
  content TEXT NOT NULL,
  -- メタデータ（提案した施設IDなど）
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_logs_user_id ON public.chat_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_logs_session_id ON public.chat_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_chat_logs_created_at ON public.chat_logs(created_at DESC);

-- ================================================
-- 5. matches table
-- ================================================
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  care_receiver_id UUID REFERENCES public.care_receivers(id) ON DELETE SET NULL,
  -- ステータス管理
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN (
    'proposed',         -- AIが提案済み
    'viewed',           -- ユーザーが詳細を閲覧
    'tour_requested',   -- 見学リクエスト済み
    'tour_scheduled',   -- 見学日程確定
    'tour_completed',   -- 見学完了
    'contracted',       -- 成約
    'declined',         -- 辞退
    'cancelled'         -- キャンセル
  )),
  -- 見学予約情報
  tour_date TIMESTAMPTZ,
  tour_notes TEXT,
  -- AIによるマッチングスコア（0-100）
  match_score INTEGER CHECK (match_score >= 0 AND match_score <= 100),
  -- AIがマッチングした理由
  match_reason TEXT,
  -- 担当者情報
  staff_name TEXT,
  staff_contact TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, facility_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_user_id ON public.matches(user_id);
CREATE INDEX IF NOT EXISTS idx_matches_facility_id ON public.matches(facility_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON public.matches(status);

-- ================================================
-- updated_at 自動更新トリガー
-- ================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_care_receivers_updated_at
  BEFORE UPDATE ON public.care_receivers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_facilities_updated_at
  BEFORE UPDATE ON public.facilities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_matches_updated_at
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ================================================
-- Row Level Security (RLS) 設定
-- ================================================

-- users テーブル
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (line_user_id = current_setting('app.line_user_id', TRUE));

CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT WITH CHECK (line_user_id = current_setting('app.line_user_id', TRUE));

CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (line_user_id = current_setting('app.line_user_id', TRUE));

-- care_receivers テーブル (最高機密 - ユーザー本人のみ)
ALTER TABLE public.care_receivers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "care_receivers_select_own" ON public.care_receivers
  FOR SELECT USING (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

CREATE POLICY "care_receivers_insert_own" ON public.care_receivers
  FOR INSERT WITH CHECK (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

CREATE POLICY "care_receivers_update_own" ON public.care_receivers
  FOR UPDATE USING (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

CREATE POLICY "care_receivers_delete_own" ON public.care_receivers
  FOR DELETE USING (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

-- facilities テーブル (全員が読み取り可能、書き込みは管理者のみ)
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "facilities_select_all" ON public.facilities
  FOR SELECT USING (is_active = TRUE);

-- 管理者ロール（service_role）は全操作可能（Supabaseデフォルト動作）

-- chat_logs テーブル
ALTER TABLE public.chat_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "chat_logs_select_own" ON public.chat_logs
  FOR SELECT USING (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

CREATE POLICY "chat_logs_insert_own" ON public.chat_logs
  FOR INSERT WITH CHECK (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

-- matches テーブル
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "matches_select_own" ON public.matches
  FOR SELECT USING (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

CREATE POLICY "matches_insert_own" ON public.matches
  FOR INSERT WITH CHECK (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

CREATE POLICY "matches_update_own" ON public.matches
  FOR UPDATE USING (
    user_id IN (
      SELECT id FROM public.users
      WHERE line_user_id = current_setting('app.line_user_id', TRUE)
    )
  );

-- ================================================
-- サンプルデータ (施設)
-- ================================================
INSERT INTO public.facilities (
  name, facility_type, prefecture, city, address,
  monthly_fee_min, monthly_fee_max,
  initial_cost_min, initial_cost_max,
  vacancy_status, supported_medical_care, accepted_care_levels,
  features, phone, description, rating, review_count, image_urls
) VALUES
(
  'さくら苑', 'tokuyou', '東京都', '世田谷区', '世田谷区用賀1-1-1',
  13, 16, 0, 0,
  'available',
  '["suction", "oxygen_therapy", "insulin_injection"]',
  '["care3","care4","care5"]',
  '["individual_rooms", "garden", "rehabilitation", "dementia_care"]',
  '03-1234-5678',
  '緑豊かな環境で、一人ひとりに寄り添った介護を提供します。リハビリ専門スタッフが常駐し、生活の質の向上をサポートします。',
  4.2, 48,
  '["https://images.unsplash.com/photo-1559599101-f09722fb4948?w=800"]'
),
(
  'ケアホーム青葉', 'yuryou_rouhin', '東京都', '杉並区', '杉並区荻窪3-2-5',
  22, 35, 100, 300,
  'available',
  '["tube_feeding", "suction", "oxygen_therapy", "insulin_injection", "iv_drip"]',
  '["care1","care2","care3","care4","care5"]',
  '["private_rooms", "restaurant", "beauty_salon", "activities", "24h_nursing"]',
  '03-2345-6789',
  '24時間看護師常駐の安心介護。レストランでは管理栄養士が監修したお食事を提供。入居者が生き生きと暮らせる環境づくりに取り組んでいます。',
  4.5, 127,
  '["https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800"]'
),
(
  'グループホームひまわり', 'group_home', '神奈川県', '横浜市', '横浜市港北区新横浜2-3-4',
  15, 20, 0, 50,
  'waitlist',
  '["insulin_injection", "oral_care"]',
  '["care1","care2","care3"]',
  '["small_group", "homelike", "dementia_care", "cooking_together"]',
  '045-3456-7890',
  '認知症の方が共同生活を送るグループホームです。少人数制で家庭的な雰囲気の中、自分らしい生活をサポートします。',
  4.0, 33,
  '["https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800"]'
),
(
  '老健センター東京リハビリ', 'roujin_hoken', '東京都', '江東区', '江東区有明4-5-6',
  14, 18, 0, 0,
  'available',
  '["tube_feeding", "suction", "oxygen_therapy", "insulin_injection", "tracheotomy", "iv_drip"]',
  '["care1","care2","care3","care4","care5"]',
  '["rehabilitation", "pt_ot_st", "dementia_care", "home_discharge_support"]',
  '03-4567-8901',
  'リハビリテーションに特化した介護老人保健施設。理学療法士・作業療法士・言語聴覚士が在籍し、在宅復帰を強力にサポートします。',
  4.3, 89,
  '["https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=800"]'
),
(
  'サービス付き高齢者住宅 みどり', 'saabisu_koukou', '埼玉県', 'さいたま市', 'さいたま市浦和区常盤1-2-3',
  12, 18, 0, 30,
  'available',
  '["insulin_injection", "oral_care", "skin_care"]',
  '["support1","support2","care1","care2","care3"]',
  '["individual_units", "concierge", "nearby_hospital", "pet_friendly"]',
  '048-5678-9012',
  '自立した生活を維持しながら、必要なサポートを受けられるサ高住。生活相談員が365日対応し、安心の毎日を支えます。',
  3.9, 21,
  '["https://images.unsplash.com/photo-1582719471384-894fbb16e074?w=800"]'
);
