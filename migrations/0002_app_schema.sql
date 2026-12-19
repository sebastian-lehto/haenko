PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  auth_subject TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profile_facts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  text_fi TEXT NOT NULL,
  text_en TEXT NOT NULL,
  approval TEXT NOT NULL CHECK (
    approval IN ('draft', 'approved', 'rejected')
  ),
  skill_level TEXT CHECK (
    skill_level IN ('professional', 'project', 'coursework', 'exposure')
  ),
  experience_type TEXT CHECK (
    experience_type IN (
      'paid_software',
      'paid_other',
      'personal_project',
      'team_project',
      'studies'
    )
  ),
  ownership TEXT CHECK (ownership IN ('mine', 'team', 'unclear')),
  language_review TEXT NOT NULL CHECK (
    language_review IN ('current', 'needs_review')
  ),
  structured_metadata TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(structured_metadata)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS profile_facts_user_id_idx
  ON profile_facts(user_id);

CREATE TABLE IF NOT EXISTS preferences (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  culture_preferences TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(culture_preferences)),
  weights TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(weights)),
  version INTEGER NOT NULL CHECK (version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, version)
);

CREATE INDEX IF NOT EXISTS preferences_user_id_idx
  ON preferences(user_id);

CREATE TABLE IF NOT EXISTS eligibility_gates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gate_type TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  mode TEXT NOT NULL CHECK (mode IN ('hard_reject', 'warning')),
  config TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(config)),
  version INTEGER NOT NULL CHECK (version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS eligibility_gates_user_id_idx
  ON eligibility_gates(user_id);

CREATE TABLE IF NOT EXISTS usage_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  stage TEXT NOT NULL,
  request_count INTEGER NOT NULL CHECK (request_count >= 0),
  input_tokens INTEGER NOT NULL CHECK (input_tokens >= 0),
  output_tokens INTEGER NOT NULL CHECK (output_tokens >= 0),
  estimated_cost TEXT NOT NULL,
  outcome TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, day, stage)
);

CREATE INDEX IF NOT EXISTS usage_ledger_user_day_idx
  ON usage_ledger(user_id, day);
