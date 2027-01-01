-- ============================================================================
-- Masir-e Noor (مسیر نور) — Mab'ath Interactive Contest
-- Portable PostgreSQL Schema (16 Normalized Tables)
-- Compatible with Google Cloud SQL PostgreSQL & ParsPack Ubuntu VPS PostgreSQL
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eitaa_user_id TEXT UNIQUE NOT NULL,
  eitaa_verified BOOLEAN NOT NULL DEFAULT FALSE,
  auth_method TEXT NOT NULL CHECK (auth_method IN ('eitaa_sdk', 'phone_verification')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone_number TEXT UNIQUE NOT NULL,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. admins
CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'editor')),
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. contests
CREATE TABLE IF NOT EXISTS contests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  main_message TEXT NOT NULL,
  organizer_name TEXT NOT NULL,
  organizer_subtitle TEXT NOT NULL,
  start_date DATE NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Tehran',
  question_duration_seconds INTEGER NOT NULL DEFAULT 20,
  questions_per_session INTEGER NOT NULL DEFAULT 10,
  max_score INTEGER NOT NULL DEFAULT 80,
  raffle_min_score INTEGER NOT NULL DEFAULT 40,
  max_raffle_tickets INTEGER NOT NULL DEFAULT 8,
  emergency_pause BOOLEAN NOT NULL DEFAULT FALSE,
  contact_info TEXT,
  feedback_form_url TEXT,
  raffle_finalized BOOLEAN NOT NULL DEFAULT FALSE,
  raffle_finalized_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. contest_days
CREATE TABLE IF NOT EXISTS contest_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contest_id UUID NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number BETWEEN 1 AND 4),
  weekday_fa TEXT NOT NULL,
  contest_date DATE NOT NULL,
  title_fa TEXT NOT NULL,
  theme_fa TEXT,
  UNIQUE (contest_id, day_number)
);

-- 5. sessions
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contest_id UUID NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  day_id UUID NOT NULL REFERENCES contest_days(id) ON DELETE CASCADE,
  session_index INTEGER NOT NULL CHECK (session_index BETWEEN 0 AND 7),
  slot TEXT NOT NULL CHECK (slot IN ('morning', 'night')),
  title_fa TEXT NOT NULL,
  open_time TEXT NOT NULL,
  close_time TEXT NOT NULL,
  extension_minutes INTEGER NOT NULL DEFAULT 0,
  opens_at TIMESTAMPTZ NOT NULL,
  closes_at TIMESTAMPTZ NOT NULL,
  manual_status TEXT NOT NULL DEFAULT 'auto' CHECK (manual_status IN ('auto', 'active', 'closed', 'paused')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (contest_id, session_index)
);

-- 6. questions
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  pool TEXT NOT NULL CHECK (pool IN ('active', 'reserve')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'challenging')),
  question_text TEXT NOT NULL,
  correct_option_code CHAR(1) NOT NULL CHECK (correct_option_code IN ('A', 'B', 'C', 'D')),
  explanation TEXT NOT NULL,
  source TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('approved', 'pending', 'draft')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. answer_options
CREATE TABLE IF NOT EXISTS answer_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  option_code CHAR(1) NOT NULL CHECK (option_code IN ('A', 'B', 'C', 'D')),
  option_text TEXT NOT NULL,
  UNIQUE (question_id, option_code)
);

-- 8. question_assignments
CREATE TABLE IF NOT EXISTS question_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 10),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, question_id),
  UNIQUE (session_id, position)
);

-- 9. session_participations (strictly 1 participation per user per session)
CREATE TABLE IF NOT EXISTS session_participations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  score INTEGER NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 10),
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE (user_id, session_id)
);

-- 10. attempts
CREATE TABLE IF NOT EXISTS attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participation_id UUID UNIQUE NOT NULL REFERENCES session_participations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  question_order JSONB NOT NULL,
  option_orders JSONB NOT NULL,
  current_index INTEGER NOT NULL DEFAULT 0,
  current_question_started_at TIMESTAMPTZ,
  current_question_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- 11. answers
CREATE TABLE IF NOT EXISTS answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
  selected_option_code CHAR(1),
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  is_unanswered BOOLEAN NOT NULL DEFAULT FALSE,
  points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded IN (0, 1)),
  question_started_at TIMESTAMPTZ NOT NULL,
  question_expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  UNIQUE (attempt_id, question_id)
);

-- 12. score_ledger (immutable auditable ledger)
CREATE TABLE IF NOT EXISTS score_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES sessions(id) ON DELETE SET NULL,
  attempt_id UUID REFERENCES attempts(id) ON DELETE SET NULL,
  delta INTEGER NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('session_answer', 'admin_correction')),
  reason TEXT NOT NULL,
  actor_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. raffle_tickets
CREATE TABLE IF NOT EXISTS raffle_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  final_score INTEGER NOT NULL,
  ticket_count INTEGER NOT NULL CHECK (ticket_count BETWEEN 0 AND 8),
  draw_batch_id TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. raffle_draws
CREATE TABLE IF NOT EXISTS raffle_draws (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eligible_count INTEGER NOT NULL,
  total_tickets INTEGER NOT NULL,
  winner_count INTEGER NOT NULL,
  seed_hash TEXT NOT NULL,
  actor_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  winners_json JSONB NOT NULL,
  drawn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. user_consents
CREATE TABLE IF NOT EXISTS user_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_version TEXT NOT NULL,
  accepted BOOLEAN NOT NULL,
  user_agent TEXT,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. admin_audit_logs
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
  admin_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance indexes for 500+ concurrent users
CREATE INDEX IF NOT EXISTS idx_sessions_opens_closes ON sessions (opens_at, closes_at);
CREATE INDEX IF NOT EXISTS idx_participations_user ON session_participations (user_id);
CREATE INDEX IF NOT EXISTS idx_participations_session ON session_participations (session_id);
CREATE INDEX IF NOT EXISTS idx_score_ledger_user ON score_ledger (user_id);
CREATE INDEX IF NOT EXISTS idx_answers_attempt ON answers (attempt_id);
CREATE INDEX IF NOT EXISTS idx_questions_category_pool ON questions (category, pool);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON admin_audit_logs (created_at DESC);
