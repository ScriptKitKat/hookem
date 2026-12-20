-- SQLITE ONLY: do not run this file in the Supabase/PostgreSQL SQL editor.
-- Retained for the legacy SQLite prototype, migration utility, and local tests.
-- For a new Supabase project, run supabase/schema.sql (the complete setup).
-- For an existing project, follow the Supabase migration sequence in docs/SETUP.md.
-- Local prototype schema. Applicant identity is a hashed browser-session token
-- until account authentication is connected.
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL UNIQUE,
  event TEXT NOT NULL DEFAULT '2027' CHECK (event = '2027'),
  status TEXT NOT NULL CHECK (status IN ('draft', 'submitted')),
  responses TEXT NOT NULL CHECK (json_valid(responses)),
  resume_name TEXT,
  resume_type TEXT,
  resume_modified INTEGER,
  resume_data BLOB,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_at TEXT,
  CHECK (status != 'submitted' OR (submitted_at IS NOT NULL AND resume_data IS NOT NULL))
) STRICT;

-- Private organizer decisions are separate from applicant-visible status.
CREATE TABLE IF NOT EXISTS application_reviews (
  application_id TEXT PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('accepted', 'waitlisted', 'rejected')),
  reviewed_at TEXT NOT NULL,
  reviewer TEXT NOT NULL,
  revision INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS review_history (
  id INTEGER PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  previous_decision TEXT,
  decision TEXT NOT NULL,
  reviewed_at TEXT NOT NULL,
  reviewer TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS organizer_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS organizer_login_limit (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  failures INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
) STRICT;
