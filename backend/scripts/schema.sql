-- CelebBio PostgreSQL schema. Run with: npm run db:setup
--pgFormatter-ignore

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  email_verified  TIMESTAMPTZ,
  session_version INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     TEXT NOT NULL CHECK (purpose IN ('VERIFY_EMAIL', 'RESET_PASSWORD')),
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  consumed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_tokens_lookup ON otp_tokens (user_id, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS categories (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  description   TEXT NOT NULL DEFAULT '',
  is_visible    BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS biographies (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id    UUID REFERENCES categories(id) ON DELETE SET NULL,
  slug           TEXT NOT NULL UNIQUE,
  status         TEXT NOT NULL DEFAULT 'DRAFT'
                 CHECK (status IN ('DRAFT','PENDING','APPROVED','CHANGES_REQUESTED','REJECTED')),
  full_name      TEXT NOT NULL DEFAULT '',
  tagline        TEXT NOT NULL DEFAULT '',
  short_bio      TEXT NOT NULL DEFAULT '' CHECK (char_length(short_bio) <= 150),
  early_life     TEXT NOT NULL DEFAULT '',
  life_story     TEXT NOT NULL DEFAULT '',
  date_of_birth  DATE,
  birthplace     TEXT NOT NULL DEFAULT '',
  city           TEXT NOT NULL DEFAULT '',
  country        TEXT NOT NULL DEFAULT '',
  gender         TEXT NOT NULL DEFAULT '',
  languages      TEXT NOT NULL DEFAULT '',
  profile_photo  TEXT NOT NULL DEFAULT '',
  intro_video    TEXT NOT NULL DEFAULT '',
  contact_email  TEXT NOT NULL DEFAULT '',
  contact_phone  TEXT NOT NULL DEFAULT '',
  "references"   TEXT NOT NULL DEFAULT '',
  admin_note     TEXT,
  submitted_at   TIMESTAMPTZ,
  reviewed_at    TIMESTAMPTZ,
  reviewed_by_id UUID REFERENCES users(id),
  published_at   TIMESTAMPTZ,
  views          INTEGER NOT NULL DEFAULT 0,
  live_data      JSONB,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS biographies_status_idx ON biographies (status);
CREATE INDEX IF NOT EXISTS biographies_category_idx ON biographies (category_id);
CREATE INDEX IF NOT EXISTS biographies_user_idx ON biographies (user_id);
CREATE INDEX IF NOT EXISTS biographies_search_idx
  ON biographies USING gin (to_tsvector('english', full_name || ' ' || tagline || ' ' || city));
CREATE INDEX IF NOT EXISTS biographies_name_trgm_idx
  ON biographies USING gin ((lower(full_name)) gin_trgm_ops);

CREATE TABLE IF NOT EXISTS education (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  institution  TEXT NOT NULL DEFAULT '', degree TEXT NOT NULL DEFAULT '',
  start_year   INTEGER, end_year INTEGER, note TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS experiences (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  organisation TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT '',
  start_year   INTEGER, end_year INTEGER, present BOOLEAN NOT NULL DEFAULT false,
  description  TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS internships (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  organisation TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT '',
  start_year   INTEGER, end_year INTEGER, present BOOLEAN NOT NULL DEFAULT false,
  description  TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS awards (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT '', awarded_by TEXT NOT NULL DEFAULT '',
  year         INTEGER, description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS publications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT '', publisher TEXT NOT NULL DEFAULT '',
  year         INTEGER, description TEXT NOT NULL DEFAULT '', pdf_url TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS certificates (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT '', issuer TEXT NOT NULL DEFAULT '',
  year         INTEGER, file_url TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS skills (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  name         TEXT NOT NULL DEFAULT '', proficiency INTEGER NOT NULL DEFAULT 0,
  kind         TEXT NOT NULL DEFAULT 'skill' CHECK (kind IN ('skill','strength','hobby')),
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS social_links (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  platform     TEXT NOT NULL CHECK (platform IN ('instagram','x','linkedin','facebook','youtube','website')),
  url          TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  biography_id UUID REFERENCES biographies(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL, message TEXT NOT NULL,
  is_read      BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id     UUID REFERENCES users(id),
  biography_id UUID REFERENCES biographies(id) ON DELETE SET NULL,
  action       TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS biography_views (
  biography_id UUID NOT NULL REFERENCES biographies(id) ON DELETE CASCADE,
  visitor_key  TEXT NOT NULL,
  view_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (biography_id, visitor_key, view_date)
);

-- ============================================================================
-- Psychometric test (additive only — no existing table is altered or dropped)
-- ============================================================================

CREATE TABLE IF NOT EXISTS psychometric_personality_questions (
  id            SERIAL PRIMARY KEY,
  item_number   INTEGER NOT NULL UNIQUE CHECK (item_number BETWEEN 1 AND 50),
  trait         TEXT NOT NULL CHECK (trait IN
                  ('extraversion','agreeableness','conscientiousness','emotional_stability','intellect')),
  text          TEXT NOT NULL,
  key_direction INTEGER NOT NULL CHECK (key_direction IN (1, -1))
);

CREATE TABLE IF NOT EXISTS psychometric_aptitude_questions (
  id            SERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  section       TEXT NOT NULL CHECK (section IN ('logical','numerical','verbal')),
  position      INTEGER NOT NULL,
  question      TEXT NOT NULL,
  options       JSONB NOT NULL,
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  is_sample     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT aptitude_four_options CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) = 4)
);

CREATE TABLE IF NOT EXISTS psychometric_attempts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  status              TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted')),
  consent_at          TIMESTAMPTZ,
  aptitude_started_at TIMESTAMPTZ,
  aptitude_expires_at TIMESTAMPTZ,
  submitted_at        TIMESTAMPTZ,
  personality_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  aptitude_answers    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS psychometric_results (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id         UUID NOT NULL UNIQUE REFERENCES psychometric_attempts(id) ON DELETE CASCADE,
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  personality_scores JSONB,
  personality_complete BOOLEAN NOT NULL DEFAULT false,
  aptitude_scores    JSONB,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
